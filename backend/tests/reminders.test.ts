import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import mongoose from 'mongoose';
import { connectTestDB, clearTestDB, disconnectTestDB } from './testHelper.js';
import { UserModel } from '../src/modules/user/user.model.js';
import { Doctor } from '../src/modules/doctor/doctor.model.js';
import { Patient } from '../src/modules/patient/patient.model.js';
import { Appointment } from '../src/modules/appointment/appointment.model.js';
import { Notification } from '../src/modules/notification/notification.model.js';
import { emailService } from '../src/services/email.service.js';
import { runReminderSweep } from '../src/services/reminder.service.js';

const HOUR_MS = 60 * 60 * 1000;

describe('Reminder Scheduler Service', () => {
  let doctorId: mongoose.Types.ObjectId;
  let verifiedPatientId: mongoose.Types.ObjectId;
  let verifiedPatientUserId: mongoose.Types.ObjectId;
  let unverifiedPatientId: mongoose.Types.ObjectId;
  let seq = 1;

  beforeAll(async () => {
    await connectTestDB();
  });

  afterAll(async () => {
    await disconnectTestDB();
  });

  beforeEach(async () => {
    await clearTestDB();
    vi.restoreAllMocks();
    seq = 1;

    const docUser = await UserModel.create({
      name: 'Dr. Reminder',
      email: 'dr.reminder@test.com',
      passwordHash: 'hash',
      role: 'doctor',
      status: 'active',
      emailVerified: true,
    });
    const doc = await Doctor.create({
      userId: docUser._id,
      specialty: 'General Medicine',
      registrationNo: 'MMC-REM-001',
      experienceYears: 5,
      consultationFee: 500,
      approvalStatus: 'approved',
      clinicRoom: 'Room 101',
    });
    doctorId = doc._id;

    const patUser1 = await UserModel.create({
      name: 'Verified Patient',
      email: 'verified.pat@test.com',
      passwordHash: 'hash',
      role: 'patient',
      status: 'active',
      emailVerified: true,
    });
    verifiedPatientUserId = patUser1._id;
    const pat1 = await Patient.create({
      userId: patUser1._id,
      name: 'Verified Patient',
      email: 'verified.pat@test.com',
      phone: '+919820100111',
      patientCode: 'P-REM-001',
    });
    verifiedPatientId = pat1._id;

    const patUser2 = await UserModel.create({
      name: 'Unverified Patient',
      email: 'unverified.pat@test.com',
      passwordHash: 'hash',
      role: 'patient',
      status: 'active',
      emailVerified: false,
    });
    const pat2 = await Patient.create({
      userId: patUser2._id,
      name: 'Unverified Patient',
      email: 'unverified.pat@test.com',
      phone: '+919820100222',
      patientCode: 'P-REM-002',
    });
    unverifiedPatientId = pat2._id;
  });

  async function seedAppointment(opts: {
    now: Date;
    hoursUntilStart: number;
    bookedHoursBeforeStart: number;
    status?: 'booked' | 'cancelled' | 'no_show' | 'completed';
    patientId?: mongoose.Types.ObjectId;
  }) {
    const n = seq++;
    const start = new Date(opts.now.getTime() + opts.hoursUntilStart * HOUR_MS + n * 60 * 1000);
    const end = new Date(start.getTime() + 30 * 60 * 1000);
    const createdAt = new Date(start.getTime() - opts.bookedHoursBeforeStart * HOUR_MS);
    const apt = await Appointment.create({
      patientId: opts.patientId ?? verifiedPatientId,
      doctorId,
      start,
      end,
      queueDate: '2026-12-25',
      tokenNumber: n,
      appointmentCode: `APT-REM-${n}`,
      status: opts.status ?? 'booked',
      source: 'website',
      fee: 500,
    });
    await Appointment.collection.updateOne(
      { _id: apt._id },
      { $set: { createdAt, updatedAt: createdAt } }
    );
    return apt;
  }

  it('skips completely when disabled', async () => {
    const now = new Date('2026-12-24T10:00:00.000Z');
    await seedAppointment({ now, hoursUntilStart: 24, bookedHoursBeforeStart: 48 });

    const emailSpy = vi.spyOn(emailService, 'sendReminderEmail');
    const result = await runReminderSweep(now, { enabled: false });

    expect(result).toEqual({ processed24h: 0, processed2h: 0, skipped: true });
    expect(emailSpy).not.toHaveBeenCalled();
  });

  it('sends 24h and 2h reminders only inside valid windows and skips invalid cases', async () => {
    const now = new Date('2026-12-24T10:00:00.000Z');

    // Valid 24h (24.0h away, booked 48h prior)
    const apt24 = await seedAppointment({ now, hoursUntilStart: 24, bookedHoursBeforeStart: 48 });
    // Valid 2h (2.0h away, booked 10h prior)
    const apt2 = await seedAppointment({ now, hoursUntilStart: 2, bookedHoursBeforeStart: 10 });
    // Out of window (26h, 22h, 3h, 1h)
    await seedAppointment({ now, hoursUntilStart: 26, bookedHoursBeforeStart: 72 });
    await seedAppointment({ now, hoursUntilStart: 22, bookedHoursBeforeStart: 72 });
    await seedAppointment({ now, hoursUntilStart: 3, bookedHoursBeforeStart: 72 });
    await seedAppointment({ now, hoursUntilStart: 1, bookedHoursBeforeStart: 72 });
    // Booked inside 24h window (booked 20h before start)
    await seedAppointment({ now, hoursUntilStart: 24, bookedHoursBeforeStart: 20 });
    // Booked inside 2h window (booked 2h before start)
    await seedAppointment({ now, hoursUntilStart: 2, bookedHoursBeforeStart: 2 });
    // Cancelled & no-show
    await seedAppointment({ now, hoursUntilStart: 24, bookedHoursBeforeStart: 48, status: 'cancelled' });
    await seedAppointment({ now, hoursUntilStart: 2, bookedHoursBeforeStart: 10, status: 'no_show' });
    // Unverified patient email
    await seedAppointment({
      now,
      hoursUntilStart: 24,
      bookedHoursBeforeStart: 48,
      patientId: unverifiedPatientId,
    });

    const emailSpy = vi.spyOn(emailService, 'sendReminderEmail').mockResolvedValue();

    const result = await runReminderSweep(now, { enabled: true });
    expect(result).toEqual({ processed24h: 1, processed2h: 1, skipped: false });
    expect(emailSpy).toHaveBeenCalledTimes(2);

    const updated24 = await Appointment.findById(apt24._id);
    const updated2 = await Appointment.findById(apt2._id);
    expect(updated24?.reminder24SentAt).toBeInstanceOf(Date);
    expect(updated2?.reminder2SentAt).toBeInstanceOf(Date);

    const notifications = await Notification.find({
      userId: verifiedPatientUserId,
      type: 'appointment_reminder',
    });
    expect(notifications).toHaveLength(2);
  });

  it('is idempotent under concurrency and across restarts', async () => {
    const now = new Date('2026-12-24T10:00:00.000Z');
    await seedAppointment({ now, hoursUntilStart: 24, bookedHoursBeforeStart: 48 });

    const emailSpy = vi.spyOn(emailService, 'sendReminderEmail').mockResolvedValue();

    // Concurrent sweeps (simulating two server instances)
    const [r1, r2] = await Promise.all([
      runReminderSweep(now, { enabled: true }),
      runReminderSweep(now, { enabled: true }),
    ]);

    expect(r1.processed24h + r2.processed24h).toBe(1);
    expect(emailSpy).toHaveBeenCalledTimes(1);

    // Subsequent sweep (simulating server restart) does not resend
    const r3 = await runReminderSweep(new Date(now.getTime() + 5 * 60 * 1000), { enabled: true });
    expect(r3.processed24h).toBe(0);
    expect(emailSpy).toHaveBeenCalledTimes(1);
  });

  it('enforces exact boundary edges for 24h (23.5h-24.5h) and 2h (1.5h-2.5h) windows', async () => {
    const now = new Date('2026-12-24T10:00:00.000Z');
    const createAtOffset = async (offsetMs: number) => {
      const n = seq++;
      const start = new Date(now.getTime() + offsetMs);
      const end = new Date(start.getTime() + 30 * 60 * 1000);
      const createdAt = new Date(start.getTime() - 48 * HOUR_MS);
      const apt = await Appointment.create({
        patientId: verifiedPatientId,
        doctorId,
        start,
        end,
        queueDate: '2026-12-25',
        tokenNumber: n,
        appointmentCode: `APT-EDGE-${n}`,
        status: 'booked',
        source: 'website',
        fee: 500,
      });
      await Appointment.collection.updateOne(
        { _id: apt._id },
        { $set: { createdAt, updatedAt: createdAt } }
      );
      return apt;
    };

    const in24Low = await createAtOffset(23.5 * HOUR_MS + 1000);
    const in24High = await createAtOffset(24.5 * HOUR_MS - 1000);
    const out24Low = await createAtOffset(23.5 * HOUR_MS - 1000);
    const out24High = await createAtOffset(24.5 * HOUR_MS + 1000);

    const in2Low = await createAtOffset(1.5 * HOUR_MS + 1000);
    const in2High = await createAtOffset(2.5 * HOUR_MS - 1000);
    const out2Low = await createAtOffset(1.5 * HOUR_MS - 1000);
    const out2High = await createAtOffset(2.5 * HOUR_MS + 1000);

    const emailSpy = vi.spyOn(emailService, 'sendReminderEmail').mockResolvedValue();
    const result = await runReminderSweep(now, { enabled: true });

    expect(result).toEqual({ processed24h: 2, processed2h: 2, skipped: false });
    expect(emailSpy).toHaveBeenCalledTimes(4);

    expect((await Appointment.findById(in24Low._id))?.reminder24SentAt).toBeInstanceOf(Date);
    expect((await Appointment.findById(in24High._id))?.reminder24SentAt).toBeInstanceOf(Date);
    expect((await Appointment.findById(out24Low._id))?.reminder24SentAt).toBeUndefined();
    expect((await Appointment.findById(out24High._id))?.reminder24SentAt).toBeUndefined();

    expect((await Appointment.findById(in2Low._id))?.reminder2SentAt).toBeInstanceOf(Date);
    expect((await Appointment.findById(in2High._id))?.reminder2SentAt).toBeInstanceOf(Date);
    expect((await Appointment.findById(out2Low._id))?.reminder2SentAt).toBeUndefined();
    expect((await Appointment.findById(out2High._id))?.reminder2SentAt).toBeUndefined();
  });
});
