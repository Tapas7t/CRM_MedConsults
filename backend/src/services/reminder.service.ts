import cron, { type ScheduledTask } from 'node-cron';
import { env } from '../config/env.js';
import { Appointment } from '../modules/appointment/appointment.model.js';
import { Patient } from '../modules/patient/patient.model.js';
import { UserModel } from '../modules/user/user.model.js';
import { Doctor } from '../modules/doctor/doctor.model.js';
import { emailService } from './email.service.js';
import { notify } from './notification.service.js';

const HOUR_MS = 60 * 60 * 1000;

let reminderTask: ScheduledTask | null = null;

function formatKolkataTimeOnly(date: Date): string {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

async function processWindow(
  now: Date,
  hoursUntil: 24 | 2,
  minHours: number,
  maxHours: number
): Promise<number> {
  const windowStart = new Date(now.getTime() + minHours * HOUR_MS);
  const windowEnd = new Date(now.getTime() + maxHours * HOUR_MS);
  const sentField = hoursUntil === 24 ? 'reminder24SentAt' : 'reminder2SentAt';

  const candidates = await Appointment.find({
    status: 'booked',
    isDeleted: false,
    start: { $gte: windowStart, $lte: windowEnd },
    [sentField]: { $eq: null },
  }).select('_id start createdAt');

  let sentCount = 0;

  for (const candidate of candidates) {
    // Skip appointments booked inside that window
    const createdAtMs = candidate.createdAt ? new Date(candidate.createdAt).getTime() : 0;
    const startMs = new Date(candidate.start).getTime();
    if (startMs - createdAtMs <= maxHours * HOUR_MS) {
      continue;
    }

    // Atomically claim the appointment so concurrent instances never double-send
    const claimed = await Appointment.findOneAndUpdate(
      {
        _id: candidate._id,
        status: 'booked',
        isDeleted: false,
        [sentField]: { $eq: null },
      },
      { $set: { [sentField]: now } },
      { new: true }
    );

    if (!claimed) {
      continue;
    }

    const patient = await Patient.findById(claimed.patientId).select('name email userId isDeleted');
    if (!patient || patient.isDeleted || !patient.email || !patient.userId) {
      continue;
    }

    const user = await UserModel.findOne({
      _id: patient.userId,
      isDeleted: false,
      status: 'active',
    }).select('emailVerified isDemo');
    if (!user || !user.emailVerified || user.isDemo) {
      continue;
    }

    const doctor = await Doctor.findById(claimed.doctorId)
      .select('clinicRoom userId')
      .populate('userId', 'name');
    const doctorUser = doctor?.userId as { name?: string } | undefined;
    const doctorName = doctorUser?.name || 'Dr. Medical Consultant';
    const clinicRoom = doctor?.clinicRoom || 'Room 101';
    const timeStr = formatKolkataTimeOnly(new Date(claimed.start));

    await emailService.sendReminderEmail(patient.email, patient.name, {
      doctorName,
      dateStr: claimed.queueDate,
      timeStr,
      clinicRoom,
      hoursUntil,
    });

    await notify(
      patient.userId,
      'appointment_reminder',
      hoursUntil === 24 ? 'Appointment Tomorrow' : 'Appointment in 2 Hours',
      `Reminder: your appointment with ${doctorName} is on ${claimed.queueDate} at ${timeStr}.`,
      `/appointments/${claimed._id}`
    );

    sentCount++;
  }

  return sentCount;
}

export async function runReminderSweep(
  now: Date = new Date(),
  options: { enabled?: boolean } = {}
): Promise<{ processed24h: number; processed2h: number; skipped: boolean }> {
  const enabled = options.enabled ?? env.REMINDERS_ENABLED;
  if (!enabled) {
    return { processed24h: 0, processed2h: 0, skipped: true };
  }

  const processed24h = await processWindow(now, 24, 23.5, 24.5);
  const processed2h = await processWindow(now, 2, 1.5, 2.5);

  return { processed24h, processed2h, skipped: false };
}

export function startReminderScheduler(): void {
  if (!env.REMINDERS_ENABLED || env.NODE_ENV === 'test' || reminderTask) {
    return;
  }

  reminderTask = cron.schedule('*/5 * * * *', () => {
    runReminderSweep().catch((err) => {
      console.error('Reminder sweep error (silenced):', (err as Error)?.message || err);
    });
  });
}

export function stopReminderScheduler(): void {
  if (reminderTask) {
    reminderTask.stop();
    reminderTask = null;
  }
}
