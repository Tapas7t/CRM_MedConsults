import { describe, it, expect, vi, afterEach } from 'vitest';
import type { Transporter } from 'nodemailer';
import { emailService, escapeHtml } from '../src/services/email.service.js';
import { envSchema } from '../src/config/env.js';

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
