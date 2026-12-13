import nodemailer, { type Transporter } from 'nodemailer';
import mongoose from 'mongoose';
import { env } from '../config/env.js';

const DEMO_SKIP_EMAILS = new Set([
  'patient@medconsults.example',
  'dr1@medconsults.example',
  'dr1@gmail.com',
  'staff@medconsults.example',
  'admin@medconsults.example',
]);

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function wrapSimpleHtml(title: string, paragraphs: string[]): string {
  const safeTitle = escapeHtml(title);
  const body = paragraphs
    .map((p) => `<p style="margin:0 0 12px 0;line-height:1.5;color:#0F292B;">${p}</p>`)
    .join('');

  return [
    '<!DOCTYPE html>',
    '<html lang="en">',
    '<head><meta charset="utf-8"><title>' + safeTitle + '</title></head>',
    '<body style="margin:0;padding:24px;font-family:Arial,Helvetica,sans-serif;background-color:#ffffff;color:#0F292B;">',
    '<div style="max-width:560px;margin:0 auto;border:1px solid #C8DED9;border-radius:8px;padding:24px;">',
    `<h2 style="margin:0 0 16px 0;font-size:18px;color:#0D3B3E;">${safeTitle}</h2>`,
    body,
    '<p style="margin:20px 0 0 0;font-size:13px;color:#4A6062;">Warm regards,<br>MedConsults Clinic Team<br>Bandra West, Mumbai</p>',
    '</div>',
    '</body>',
    '</html>',
  ].join('');
}

export interface SendMailOptions {
  to: string;
  subject: string;
  text: string;
  html?: string;
  link?: string;
  template?: string;
  timeoutMs?: number;
  backoffMs?: number;
}

class EmailService {
  private transporter: Transporter | null = null;
  public lastMail?: { to: string; subject: string; text: string; html?: string; link?: string };

  constructor() {
    if (env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS) {
      this.transporter = nodemailer.createTransport({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT || 587,
        secure: env.SMTP_PORT === 465,
        connectionTimeout: 5000,
        greetingTimeout: 5000,
        socketTimeout: 10000,
        auth: {
          user: env.SMTP_USER,
          pass: env.SMTP_PASS,
        },
      });
    }
  }

  /**
   * Allows tests to inject a mock transporter or clear it to test console fallback.
   */
  setTransporterForTesting(transporter: Transporter | null): void {
    this.transporter = transporter;
  }

  /**
   * Sends an email with timeout and up to 2 retries with exponential backoff.
   * Falls back to server console output in development/test when SMTP is not configured.
   * Failures are logged without email addresses or tokens and never break the main action.
   */
  async sendMail({
    to,
    subject,
    text,
    html,
    link,
    template = 'generic',
    timeoutMs = 10000,
    backoffMs = 250,
  }: SendMailOptions): Promise<boolean> {
    this.lastMail = { to, subject, text, html, link };

    // Never send real SMTP emails to demo accounts
    const normalizedTo = to.trim().toLowerCase();
    let isDemoRecipient = DEMO_SKIP_EMAILS.has(normalizedTo);
    if (!isDemoRecipient && mongoose.connection.readyState === 1 && mongoose.connection.db) {
      try {
        const found = await mongoose.connection.db
          .collection('users')
          .findOne({ email: normalizedTo, isDemo: true }, { projection: { _id: 1 } });
        isDemoRecipient = Boolean(found);
      } catch {
        // Ignore lookup error
      }
    }
    if (isDemoRecipient) {
      console.log(`[EMAIL DEMO SKIPPED] template=${template}`);
      return true;
    }

    if (!this.transporter) {
      if (env.NODE_ENV === 'development' || env.NODE_ENV === 'test') {
        console.log(`\n================== [EMAIL DEV CONSOLE] ==================`);
        console.log(`To: ${to}`);
        console.log(`Subject: ${subject}`);
        if (link) {
          console.log(`Link: ${link}`);
        }
        console.log(`Body:\n${text}`);
        console.log(`=========================================================\n`);
        return true;
      }
      console.error(`Email send failed [template=${template}]: SMTP configuration missing.`);
      return false;
    }

    const maxAttempts = 3; // initial attempt + up to 2 retries
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        await Promise.race([
          this.transporter.sendMail({
            from: env.EMAIL_FROM || 'MedConsults Clinic <noreply@medconsults.com>',
            to,
            subject,
            text,
            ...(html ? { html } : {}),
          }),
          new Promise<never>((_, reject) => {
            const timer = setTimeout(() => reject(new Error('SMTP_TIMEOUT')), timeoutMs);
            if (typeof timer.unref === 'function') timer.unref();
          }),
        ]);
        return true;
      } catch (err: unknown) {
        const errCode = (err as { code?: string; message?: string })?.code || 'SEND_ERROR';
        if (attempt < maxAttempts) {
          const delay = backoffMs * attempt;
          await new Promise((r) => setTimeout(r, delay));
          continue;
        }
        // Log failure without recipient email address, tokens, or personal data
        console.error(
          `Email send failed after ${maxAttempts} attempts [template=${template}, code=${errCode}].`
        );
        return false;
      }
    }
    return false;
  }

  /**
   * Sends an email verification link to a newly registered user.
   */
  async sendVerificationEmail(to: string, name: string, token: string): Promise<void> {
    const link = `${env.CLIENT_URL}/verify-email?token=${encodeURIComponent(token)}`;
    const subject = 'Verify your email - MedConsults Clinic';
    const text = `Dear ${name},

Thank you for registering with MedConsults Clinic.

Please verify your email address by navigating to the following link:
${link}

This verification link is valid for 15 minutes and can only be used once.

If you did not register for an account, please disregard this email.

Warm regards,
MedConsults Clinic Team
Bandra West, Mumbai`;

    const html = wrapSimpleHtml('Verify your email', [
      `Dear ${escapeHtml(name)},`,
      'Thank you for registering with MedConsults Clinic.',
      `Please verify your email address by opening this link:<br><a href="${escapeHtml(link)}" style="color:#0D3B3E;">${escapeHtml(link)}</a>`,
      'This verification link is valid for 15 minutes and can only be used once.',
      'If you did not register for an account, please disregard this email.',
    ]);

    await this.sendMail({ to, subject, text, html, link, template: 'verification' });
  }

  /**
   * Sends a password reset link to a user.
   */
  async sendPasswordResetEmail(to: string, name: string, token: string): Promise<void> {
    const link = `${env.CLIENT_URL}/reset-password?token=${encodeURIComponent(token)}`;
    const subject = 'Password Reset Request - MedConsults Clinic';
    const text = `Dear ${name},

We received a request to reset the password for your MedConsults Clinic account.

You can set a new password by visiting the following link:
${link}

This password reset link is valid for 15 minutes and can only be used once.

If you did not request a password reset, please secure your account immediately or disregard this email.

Warm regards,
MedConsults Clinic Team
Bandra West, Mumbai`;

    const html = wrapSimpleHtml('Password Reset Request', [
      `Dear ${escapeHtml(name)},`,
      'We received a request to reset the password for your MedConsults Clinic account.',
      `Set a new password by opening this link:<br><a href="${escapeHtml(link)}" style="color:#0D3B3E;">${escapeHtml(link)}</a>`,
      'This password reset link is valid for 15 minutes and can only be used once.',
      'If you did not request a password reset, please disregard this email.',
    ]);

    await this.sendMail({ to, subject, text, html, link, template: 'password_reset' });
  }

  /**
   * Sends a set-password invitation link to a newly created staff or admin team member.
   */
  async sendStaffSetPasswordEmail(to: string, name: string, token: string): Promise<void> {
    const link = `${env.CLIENT_URL}/reset-password?token=${encodeURIComponent(token)}`;
    const subject = 'Set Your Team Account Password - MedConsults Clinic';
    const text = `Dear ${name},

Your MedConsults Clinic team account has been created.

Please set your password by visiting the following link:
${link}

This link is valid for 24 hours and can only be used once.

Warm regards,
MedConsults Clinic Team
Bandra West, Mumbai`;

    const html = wrapSimpleHtml('Set Your Team Account Password', [
      `Dear ${escapeHtml(name)},`,
      'Your MedConsults Clinic team account has been created.',
      `Please set your password by opening this link:<br><a href="${escapeHtml(link)}" style="color:#0D3B3E;">${escapeHtml(link)}</a>`,
      'This link is valid for 24 hours and can only be used once.',
    ]);

    await this.sendMail({ to, subject, text, html, link, template: 'staff_set_password' });
  }

  /**
   * Sends a booking confirmation email to the patient with OPD token and appointment code.
   */
  async sendBookingConfirmationEmail(
    to: string,
    patientName: string,
    details: {
      doctorName: string;
      dateStr: string;
      timeStr: string;
      tokenNumber: number;
      appointmentCode: string;
      clinicRoom: string;
    }
  ): Promise<void> {
    const subject = `Appointment Confirmed - Token #${details.tokenNumber} - MedConsults Clinic`;
    const text = `Dear ${patientName},

Your appointment with ${details.doctorName} has been confirmed.

Details:
Date: ${details.dateStr}
Time: ${details.timeStr}
OPD Token: #${details.tokenNumber}
Appointment Code: ${details.appointmentCode}
Location: ${details.clinicRoom}, MedConsults Clinic, Bandra West, Mumbai

Payment of your consultation fee is due at the reception desk upon check-in.

Warm regards,
MedConsults Clinic Team
Bandra West, Mumbai`;

    const html = wrapSimpleHtml('Appointment Confirmed', [
      `Dear ${escapeHtml(patientName)},`,
      `Your appointment with <strong>${escapeHtml(details.doctorName)}</strong> has been confirmed.`,
      `<strong>Date:</strong> ${escapeHtml(details.dateStr)}<br><strong>Time:</strong> ${escapeHtml(details.timeStr)}<br><strong>OPD Token:</strong> #${escapeHtml(String(details.tokenNumber))}<br><strong>Appointment Code:</strong> ${escapeHtml(details.appointmentCode)}<br><strong>Location:</strong> ${escapeHtml(details.clinicRoom)}, MedConsults Clinic, Bandra West, Mumbai`,
      'Payment of your consultation fee is due at the reception desk upon check-in.',
    ]);

    await this.sendMail({ to, subject, text, html, template: 'booking_confirmation' });
  }

  /**
   * Sends an appointment reschedule confirmation email.
   */
  async sendRescheduleEmail(
    to: string,
    patientName: string,
    details: {
      doctorName: string;
      dateStr: string;
      timeStr: string;
      tokenNumber: number;
      appointmentCode: string;
      clinicRoom: string;
    }
  ): Promise<void> {
    const subject = `Appointment Rescheduled - Token #${details.tokenNumber} - MedConsults Clinic`;
    const text = `Dear ${patientName},

Your appointment with ${details.doctorName} has been rescheduled.

Updated Details:
Date: ${details.dateStr}
Time: ${details.timeStr}
OPD Token: #${details.tokenNumber}
Appointment Code: ${details.appointmentCode}
Location: ${details.clinicRoom}, MedConsults Clinic, Bandra West, Mumbai

Warm regards,
MedConsults Clinic Team
Bandra West, Mumbai`;

    const html = wrapSimpleHtml('Appointment Rescheduled', [
      `Dear ${escapeHtml(patientName)},`,
      `Your appointment with <strong>${escapeHtml(details.doctorName)}</strong> has been rescheduled.`,
      `<strong>Date:</strong> ${escapeHtml(details.dateStr)}<br><strong>Time:</strong> ${escapeHtml(details.timeStr)}<br><strong>OPD Token:</strong> #${escapeHtml(String(details.tokenNumber))}<br><strong>Appointment Code:</strong> ${escapeHtml(details.appointmentCode)}<br><strong>Location:</strong> ${escapeHtml(details.clinicRoom)}, MedConsults Clinic, Bandra West, Mumbai`,
    ]);

    await this.sendMail({ to, subject, text, html, template: 'reschedule' });
  }

  /**
   * Sends an appointment cancellation email.
   */
  async sendCancellationEmail(
    to: string,
    patientName: string,
    details: {
      doctorName: string;
      dateStr: string;
      timeStr: string;
      appointmentCode: string;
    }
  ): Promise<void> {
    const subject = `Appointment Cancelled (${details.appointmentCode}) - MedConsults Clinic`;
    const text = `Dear ${patientName},

Your appointment with ${details.doctorName} scheduled for ${details.dateStr} at ${details.timeStr} (Code: ${details.appointmentCode}) has been cancelled.

If you would like to book another slot, please visit our clinic portal.

Warm regards,
MedConsults Clinic Team
Bandra West, Mumbai`;

    const html = wrapSimpleHtml('Appointment Cancelled', [
      `Dear ${escapeHtml(patientName)},`,
      `Your appointment with <strong>${escapeHtml(details.doctorName)}</strong> scheduled for ${escapeHtml(details.dateStr)} at ${escapeHtml(details.timeStr)} (Code: ${escapeHtml(details.appointmentCode)}) has been cancelled.`,
      'If you would like to book another slot, please visit our clinic portal.',
    ]);

    await this.sendMail({ to, subject, text, html, template: 'cancellation' });
  }

  /**
   * Sends a 24-hour or 2-hour appointment reminder email.
   */
  async sendReminderEmail(
    to: string,
    patientName: string,
    details: {
      doctorName: string;
      dateStr: string;
      timeStr: string;
      clinicRoom: string;
      hoursUntil: 24 | 2;
    }
  ): Promise<void> {
    const windowLabel = details.hoursUntil === 24 ? 'tomorrow' : 'in 2 hours';
    const subject = `Appointment Reminder (${details.hoursUntil}h) - MedConsults Clinic`;
    const text = `Dear ${patientName},

This is a reminder that you have an appointment with ${details.doctorName} ${windowLabel}.

Date: ${details.dateStr}
Time: ${details.timeStr}
Location: ${details.clinicRoom}, MedConsults Clinic, Bandra West, Mumbai

Please arrive 10 minutes before your scheduled slot.

Warm regards,
MedConsults Clinic Team
Bandra West, Mumbai`;

    const html = wrapSimpleHtml('Appointment Reminder', [
      `Dear ${escapeHtml(patientName)},`,
      `This is a reminder that you have an appointment with <strong>${escapeHtml(details.doctorName)}</strong> ${escapeHtml(windowLabel)}.`,
      `<strong>Date:</strong> ${escapeHtml(details.dateStr)}<br><strong>Time:</strong> ${escapeHtml(details.timeStr)}<br><strong>Location:</strong> ${escapeHtml(details.clinicRoom)}, MedConsults Clinic, Bandra West, Mumbai`,
      'Please arrive 10 minutes before your scheduled slot.',
    ]);

    await this.sendMail({ to, subject, text, html, template: `reminder_${details.hoursUntil}h` });
  }
}

export const emailService = new EmailService();
