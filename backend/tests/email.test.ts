import { describe, it, expect, vi, afterEach, beforeAll, afterAll, beforeEach } from 'vitest';
import type { Transporter } from 'nodemailer';
import request from 'supertest';
import { app } from '../src/app.js';
import { emailService, escapeHtml } from '../src/services/email.service.js';
import { envSchema } from '../src/config/env.js';
import { connectTestDB, clearTestDB, disconnectTestDB } from './testHelper.js';
import { UserModel } from '../src/modules/user/user.model.js';
import { Doctor } from '../src/modules/doctor/doctor.model.js';
import { Patient } from '../src/modules/patient/patient.model.js';
import { Appointment } from '../src/modules/appointment/appointment.model.js';
import { signAccess } from '../src/utils/jwt.js';

describe('Email Service & Templates', () => {
  afterEach(() => {
    emailService.setTransporterForTesting(null);
    vi.restoreAllMocks();
  });

  it('escapes HTML special characters in escapeHtml', () => {
    const raw = `<script>alert("xss")</script> & 'test'`;
    expect(escapeHtml(raw)).toBe(
      '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; &amp; &#39;test&#39;'
    );
  });

  it('HTML-escapes dynamic values in templates and includes no tracking pixels or images', async () => {
    const sendMailMock = vi.fn().mockResolvedValue({ messageId: 'ok' });
    emailService.setTransporterForTesting({ sendMail: sendMailMock } as unknown as Transporter);

    const xssName = '<img src="https://evil.test/px.gif" onerror="alert(1)">';
    const xssDoctor = 'Dr. <script>bad()</script>';

    await emailService.sendBookingConfirmationEmail('patient@example.com', xssName, {
      doctorName: xssDoctor,
      dateStr: '2026-12-20',
      timeStr: '10:00 AM',
      tokenNumber: 7,
      appointmentCode: 'APT-XSS1',
      clinicRoom: 'Room <b>101</b>',
    });

    await emailService.sendVerificationEmail('patient@example.com', xssName, 'raw-verify-token');
    await emailService.sendPasswordResetEmail('patient@example.com', xssName, 'raw-reset-token');
    await emailService.sendStaffSetPasswordEmail('staff@example.com', xssName, 'raw-staff-token');
    await emailService.sendRescheduleEmail('patient@example.com', xssName, {
      doctorName: xssDoctor,
      dateStr: '2026-12-21',
      timeStr: '11:00 AM',
      tokenNumber: 8,
      appointmentCode: 'APT-XSS1',
      clinicRoom: 'Room 102',
    });
    await emailService.sendCancellationEmail('patient@example.com', xssName, {
      doctorName: xssDoctor,
      dateStr: '2026-12-21',
      timeStr: '11:00 AM',
      appointmentCode: 'APT-XSS1',
    });
    await emailService.sendReminderEmail('patient@example.com', xssName, {
      doctorName: xssDoctor,
      dateStr: '2026-12-21',
      timeStr: '11:00 AM',
      clinicRoom: 'Room 102',
      hoursUntil: 24,
    });

    expect(sendMailMock).toHaveBeenCalledTimes(7);

    for (const call of sendMailMock.mock.calls) {
      const msg = call[0] as { html: string; text: string };
      expect(msg.html).not.toContain('<script>');
      expect(msg.html).not.toMatch(/<img\b/i);
      expect(msg.html).not.toContain('<img src=');
      expect(msg.html).toContain('&lt;img src=&quot;https://evil.test/px.gif&quot;');
    }
  });

  it('retries up to 2 times with backoff and succeeds if a retry succeeds', async () => {
    const sendMailMock = vi
      .fn()
      .mockRejectedValueOnce(Object.assign(new Error('temp fail 1'), { code: 'ETIMEDOUT' }))
      .mockRejectedValueOnce(Object.assign(new Error('temp fail 2'), { code: 'ECONNRESET' }))
      .mockResolvedValueOnce({ messageId: 'ok-3' });

    emailService.setTransporterForTesting({ sendMail: sendMailMock } as unknown as Transporter);

    const ok = await emailService.sendMail({
      to: 'patient@example.com',
      subject: 'Test',
      text: 'Hello',
      template: 'test_retry',
      timeoutMs: 500,
      backoffMs: 5,
    });

    expect(ok).toBe(true);
    expect(sendMailMock).toHaveBeenCalledTimes(3);
  });

  it('logs failure without email address or token after exhausting retries and never throws', async () => {
    const sendMailMock = vi
      .fn()
      .mockRejectedValue(Object.assign(new Error('smtp down'), { code: 'ECONNREFUSED' }));
    emailService.setTransporterForTesting({ sendMail: sendMailMock } as unknown as Transporter);

    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const ok = await emailService.sendMail({
      to: 'secret-patient@example.com',
      subject: 'Verify',
      text: 'Token: secret-token-123',
      link: 'https://app.test/verify?token=secret-token-123',
      template: 'verification',
      timeoutMs: 500,
      backoffMs: 5,
    });

    expect(ok).toBe(false);
    expect(sendMailMock).toHaveBeenCalledTimes(3);
    expect(errorSpy).toHaveBeenCalledTimes(1);

    const logged = String(errorSpy.mock.calls[0]?.[0] || '');
    expect(logged).toContain('verification');
    expect(logged).toContain('ECONNREFUSED');
    expect(logged).not.toContain('secret-patient@example.com');
    expect(logged).not.toContain('secret-token-123');
  });

  it('requires all five SMTP variables in production and parses REMINDERS_ENABLED', () => {
    const baseProd = {
      NODE_ENV: 'production',
      PORT: '5000',
      MONGODB_URI: 'mongodb+srv://user:pass@cluster.mongodb.net/medconsults',
      MONGODB_URI_TEST: 'mongodb+srv://user:pass@cluster.mongodb.net/medconsults_test',
      JWT_ACCESS_SECRET: 'a'.repeat(32),
      CLIENT_URL: 'https://medconsults.example',
      CORS_ORIGINS: 'https://medconsults.example',
    };

    const missingSmtp = envSchema.safeParse(baseProd);
    expect(missingSmtp.success).toBe(false);
    if (!missingSmtp.success) {
      const paths = missingSmtp.error.issues.map((i) => i.path.join('.'));
      expect(paths).toEqual(
        expect.arrayContaining(['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS', 'EMAIL_FROM'])
      );
    }

    const validProd = envSchema.safeParse({
      ...baseProd,
      SMTP_HOST: 'smtp.example.com',
      SMTP_PORT: '587',
      SMTP_USER: 'mailer',
      SMTP_PASS: 'secret',
      EMAIL_FROM: 'MedConsults <noreply@example.com>',
      REMINDERS_ENABLED: 'true',
    });
    expect(validProd.success).toBe(true);
    if (validProd.success) {
      expect(validProd.data.REMINDERS_ENABLED).toBe(true);
    }
  });
});

describe('Email Failure Isolation on Booking', () => {
  beforeAll(async () => {
    await connectTestDB();
  });

  afterAll(async () => {
    await disconnectTestDB();
  });

  beforeEach(async () => {
    await clearTestDB();
    emailService.setTransporterForTesting(null);
    vi.restoreAllMocks();
  });

  it('never breaks appointment booking when SMTP delivery fails', async () => {
    const failingTransporter = {
      sendMail: vi.fn().mockRejectedValue(Object.assign(new Error('SMTP down'), { code: 'ECONNREFUSED' })),
    } as unknown as Transporter;
    emailService.setTransporterForTesting(failingTransporter);
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const docUser = await UserModel.create({
      name: 'Dr. MailFail',
      email: 'dr.mailfail@test.com',
      passwordHash: 'hash',
      role: 'doctor',
      status: 'active',
      emailVerified: true,
    });
    const doctor = await Doctor.create({
      userId: docUser._id,
      specialty: 'Cardiology',
      registrationNo: 'MMC-MF-001',
      experienceYears: 5,
      consultationFee: 600,
      clinicRoom: 'Room 101',
      approvalStatus: 'approved',
      slotMinutes: 15,
      weeklyAvailability: [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
        dayOfWeek,
        slots: [{ start: '09:00', end: '17:00' }],
      })),
    });

    const patUser = await UserModel.create({
      name: 'MailFail Patient',
      email: 'pat.mailfail@test.com',
      passwordHash: 'hash',
      role: 'patient',
      status: 'active',
      emailVerified: true,
    });
    await Patient.create({
      userId: patUser._id,
      name: 'MailFail Patient',
      email: 'pat.mailfail@test.com',
      phone: '+919820100999',
      patientCode: 'P-MF-001',
    });

    // Tomorrow 10:00 AM IST (+05:30)
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const dateStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(tomorrow);
    const startIso = `${dateStr}T10:00:00+05:30`;

    const token = signAccess({ userId: patUser._id.toString(), role: 'patient' });
    const res = await request(app)
      .post('/api/v1/appointments')
      .set('Authorization', `Bearer ${token}`)
      .send({
        doctorId: doctor._id.toString(),
        start: startIso,
        reason: 'Follow-up check',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    const created = await Appointment.findById(res.body.data.appointment._id);
    expect(created).not.toBeNull();
    expect(errorSpy).toHaveBeenCalled();
  });
});
