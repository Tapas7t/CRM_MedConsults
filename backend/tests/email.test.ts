import { describe, it, expect, vi, afterEach, beforeAll, afterAll, beforeEach } from 'vitest';
import type { Transporter } from 'nodemailer';
import request from 'supertest';
import { app } from '../src/app.js';
import { emailService, escapeHtml } from '../src/services/email.service.js';
import { env, envSchema } from '../src/config/env.js';
import { connectTestDB, clearTestDB, disconnectTestDB } from './testHelper.js';
import { UserModel } from '../src/modules/user/user.model.js';
import { Doctor } from '../src/modules/doctor/doctor.model.js';
import { Patient } from '../src/modules/patient/patient.model.js';
import { Appointment } from '../src/modules/appointment/appointment.model.js';
import { signAccess } from '../src/utils/jwt.js';

describe('Email Service & Templates', () => {
  afterEach(() => {
    emailService.setTransporterForTesting(null);
    emailService.setConfigForTesting(null);
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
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

    await emailService.sendBookingConfirmationEmail('patient@clinicmail.in', xssName, {
      doctorName: xssDoctor,
      dateStr: '2026-12-20',
      timeStr: '10:00 AM',
      tokenNumber: 7,
      appointmentCode: 'APT-XSS1',
      clinicRoom: 'Room <b>101</b>',
    });

    await emailService.sendVerificationEmail('patient@clinicmail.in', xssName, 'raw-verify-token');
    await emailService.sendPasswordResetEmail('patient@clinicmail.in', xssName, 'raw-reset-token');
    await emailService.sendStaffSetPasswordEmail('staff@clinicmail.in', xssName, 'raw-staff-token');
    await emailService.sendRescheduleEmail('patient@clinicmail.in', xssName, {
      doctorName: xssDoctor,
      dateStr: '2026-12-21',
      timeStr: '11:00 AM',
      tokenNumber: 8,
      appointmentCode: 'APT-XSS1',
      clinicRoom: 'Room 102',
    });
    await emailService.sendCancellationEmail('patient@clinicmail.in', xssName, {
      doctorName: xssDoctor,
      dateStr: '2026-12-21',
      timeStr: '11:00 AM',
      appointmentCode: 'APT-XSS1',
    });
    await emailService.sendReminderEmail('patient@clinicmail.in', xssName, {
      doctorName: xssDoctor,
      dateStr: '2026-12-21',
      timeStr: '11:00 AM',
      clinicRoom: 'Room 102',
      hoursUntil: 24,
    });

    expect(sendMailMock).toHaveBeenCalledTimes(7);

    // Verification email says 24 hours and builds link from CLIENT_URL
    const verifyMsg = sendMailMock.mock.calls[1][0] as { html: string; text: string };
    expect(verifyMsg.text).toContain('24 hours');
    expect(verifyMsg.html).toContain('24 hours');
    expect(verifyMsg.text).toContain(`${env.CLIENT_URL}/verify-email?token=raw-verify-token`);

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
      to: 'patient@clinicmail.in',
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
      to: 'secret-patient@clinicmail.in',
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
    expect(logged).not.toContain('secret-patient@clinicmail.in');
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
      expect(validProd.data.EMAIL_PROVIDER).toBe('smtp');
      expect(validProd.data.REMINDERS_ENABLED).toBe(true);
    }

    const missingBrevo = envSchema.safeParse({
      ...baseProd,
      EMAIL_PROVIDER: 'brevo_api',
    });
    expect(missingBrevo.success).toBe(false);
    if (!missingBrevo.success) {
      const paths = missingBrevo.error.issues.map((i) => i.path.join('.'));
      expect(paths).toEqual(expect.arrayContaining(['BREVO_API_KEY', 'EMAIL_FROM']));
      expect(paths).not.toContain('SMTP_HOST');
    }

    const validBrevo = envSchema.safeParse({
      ...baseProd,
      EMAIL_PROVIDER: 'brevo_api',
      BREVO_API_KEY: 'xkeysib-test-key',
      EMAIL_FROM: 'MedConsults <noreply@example.com>',
    });
    expect(validBrevo.success).toBe(true);
    if (validBrevo.success) {
      expect(validBrevo.data.EMAIL_PROVIDER).toBe('brevo_api');
    }
  });

  it('requires MONGODB_URI_TEST only when NODE_ENV=test and allows development/production without it', () => {
    const baseEnv = {
      PORT: '5000',
      MONGODB_URI: 'mongodb+srv://user:pass@cluster.mongodb.net/medconsults',
      JWT_ACCESS_SECRET: 'a'.repeat(32),
      CLIENT_URL: 'https://medconsults.example',
      CORS_ORIGINS: 'https://medconsults.example',
    };

    const testMissing = envSchema.safeParse({ ...baseEnv, NODE_ENV: 'test' });
    expect(testMissing.success).toBe(false);
    if (!testMissing.success) {
      expect(testMissing.error.issues.map((i) => i.path.join('.'))).toContain('MONGODB_URI_TEST');
    }

    const testValid = envSchema.safeParse({
      ...baseEnv,
      NODE_ENV: 'test',
      MONGODB_URI_TEST: 'mongodb+srv://user:pass@cluster.mongodb.net/medconsults_test',
    });
    expect(testValid.success).toBe(true);

    const devWithoutTestUri = envSchema.safeParse({ ...baseEnv, NODE_ENV: 'development' });
    expect(devWithoutTestUri.success).toBe(true);

    const prodWithoutTestUri = envSchema.safeParse({
      ...baseEnv,
      NODE_ENV: 'production',
      EMAIL_PROVIDER: 'brevo_api',
      BREVO_API_KEY: 'xkeysib-test-key',
      EMAIL_FROM: 'MedConsults <noreply@clinicmail.in>',
    });
    expect(prodWithoutTestUri.success).toBe(true);
  });

  it('sends via Brevo HTTPS API with parsed sender, headers, and logs [email] without secrets', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ messageId: 'brevo-1' }), { status: 201 })
    );
    vi.stubGlobal('fetch', fetchMock);
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

    emailService.setConfigForTesting({
      provider: 'brevo_api',
      brevoApiKey: 'xkeysib-super-secret-api-key',
      emailFrom: 'MedConsults Clinic <clinic@medconsults.com>',
    });

    emailService.logConfig();
    const ok = await emailService.sendMail({
      to: 'real-patient@clinicmail.in',
      subject: 'Your Booking',
      text: 'Plain body',
      html: '<p>Plain body</p>',
      link: 'https://app.test/verify?token=raw-secret-tok',
      template: 'booking_confirmation',
      timeoutMs: 2000,
      backoffMs: 5,
    });

    expect(ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.brevo.com/v3/smtp/email');
    expect(init.method).toBe('POST');
    expect((init.headers as Record<string, string>)['api-key']).toBe('xkeysib-super-secret-api-key');

    const body = JSON.parse(String(init.body));
    expect(body).toEqual({
      sender: { name: 'MedConsults Clinic', email: 'clinic@medconsults.com' },
      to: [{ email: 'real-patient@clinicmail.in' }],
      subject: 'Your Booking',
      textContent: 'Plain body',
      htmlContent: '<p>Plain body</p>',
    });

    const allLogs = logSpy.mock.calls.map((c) => String(c[0])).join('\n');
    expect(allLogs).toContain('[email] config provider=brevo_api credentialsSet=true');
    expect(allLogs).toContain('[email] queued template=booking_confirmation provider=brevo_api target=api.brevo.com');
    expect(allLogs).toContain(
      '[email] template=booking_confirmation provider=brevo_api target=api.brevo.com attempt=1/3 outcome=accepted'
    );
    expect(allLogs).not.toContain('xkeysib-super-secret-api-key');
    expect(allLogs).not.toContain('real-patient@clinicmail.in');
    expect(allLogs).not.toContain('raw-secret-tok');

    // Reserved/fake domains log [email] skipped reason=reserved_domain without calling fetch
    const reservedAddresses = [
      'user@example',
      'user@example.com',
      'user@example.org',
      'user@sub.test',
      'user@foo.invalid',
      'user@localhost',
      'someone@sub.medconsults.example',
    ];
    for (const addr of reservedAddresses) {
      await emailService.sendMail({
        to: addr,
        subject: 'Test',
        text: 'Test',
        template: 'verification',
      });
    }
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const skipLogs = logSpy.mock.calls.map((c) => String(c[0])).join('\n');
    expect(skipLogs).toContain('[email] skipped template=verification reason=reserved_domain');
    expect(skipLogs).not.toContain('someone@sub.medconsults.example');
  });

  it('retries Brevo API on timeout/HTTP error and strips secrets + truncates long error messages in logs', async () => {
    const longSuffix = 'x'.repeat(250);
    const abortErr = Object.assign(new Error('Aborted'), { name: 'AbortError' });
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(abortErr)
      .mockResolvedValueOnce(
        new Response(
          `Bad auth for secret-recipient@clinicmail.in key=xkeysib-secret-999 link=https://app.test/reset?token=tok-999 ${longSuffix}`,
          { status: 401, statusText: 'Unauthorized' }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          `Still failing for secret-recipient@clinicmail.in key=xkeysib-secret-999 ${longSuffix}`,
          { status: 500, statusText: 'Server Error' }
        )
      );
    vi.stubGlobal('fetch', fetchMock);
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    emailService.setConfigForTesting({
      provider: 'brevo_api',
      brevoApiKey: 'xkeysib-secret-999',
      emailFrom: 'noreply@medconsults.com',
    });

    const ok = await emailService.sendMail({
      to: 'secret-recipient@clinicmail.in',
      subject: 'Reset',
      text: 'Reset link',
      link: 'https://app.test/reset?token=tok-999',
      template: 'password_reset',
      timeoutMs: 50,
      backoffMs: 5,
    });

    expect(ok).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(warnSpy).toHaveBeenCalledTimes(3);
    expect(errorSpy).toHaveBeenCalledTimes(1);

    const warnLines = warnSpy.mock.calls.map((c) => String(c[0]));
    expect(warnLines[0]).toContain('[email] template=password_reset provider=brevo_api target=api.brevo.com attempt=1/3 outcome=error code=ETIMEDOUT');
    expect(warnLines[1]).toContain('code=HTTP_401');
    expect(warnLines[2]).toContain('code=HTTP_500');

    const msgMatch = warnLines[1].match(/message=(.*)$/);
    expect(msgMatch?.[1].length).toBeLessThanOrEqual(200);

    const combined = [...warnLines, String(errorSpy.mock.calls[0]?.[0] || '')].join('\n');
    expect(combined).toContain('[email] failed template=password_reset provider=brevo_api target=api.brevo.com attempts=3 reason=HTTP_500:');
    expect(combined).not.toContain('secret-recipient@clinicmail.in');
    expect(combined).not.toContain('xkeysib-secret-999');
    expect(combined).not.toContain('tok-999');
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

  it('sends to real users even when DEMO_MODE=true, and skips only isDemo=true accounts', async () => {
    const prevDemoMode = env.DEMO_MODE;
    (env as { DEMO_MODE: boolean }).DEMO_MODE = true;
    try {
      await UserModel.create({
        name: 'Demo Account',
        email: 'demo-user@clinicmail.in',
        passwordHash: 'hash',
        role: 'patient',
        status: 'active',
        emailVerified: true,
        isDemo: true,
      });

      const sendMailMock = vi.fn().mockResolvedValue({ messageId: 'ok' });
      emailService.setTransporterForTesting({ sendMail: sendMailMock } as unknown as Transporter);
      const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

      await emailService.sendMail({
        to: 'demo-user@clinicmail.in',
        subject: 'Demo',
        text: 'Hello',
        template: 'verification',
      });
      expect(sendMailMock).not.toHaveBeenCalled();

      await emailService.sendMail({
        to: 'real-person@clinicmail.in',
        subject: 'Real',
        text: 'Hello',
        template: 'verification',
      });
      expect(sendMailMock).toHaveBeenCalledTimes(1);

      const logs = logSpy.mock.calls.map((c) => String(c[0])).join('\n');
      expect(logs).toContain('[email] skipped template=verification reason=demo_account');
    } finally {
      (env as { DEMO_MODE: boolean }).DEMO_MODE = prevDemoMode;
    }
  });
});
