import nodemailer, { type Transporter } from 'nodemailer';
import mongoose from 'mongoose';
import { env } from '../config/env.js';

const DEFAULT_EMAIL_FROM = 'MedConsults Clinic <noreply@medconsults.com>';
const BREVO_API_URL = 'https://api.brevo.com/v3/smtp/email';

export function isReservedOrFakeEmailDomain(email: string): boolean {
  const atIndex = email.lastIndexOf('@');
  if (atIndex === -1) return false;
  const domain = email.slice(atIndex + 1).trim().toLowerCase();
  if (!domain) return false;

  return (
    domain === 'example' ||
    domain.endsWith('.example') ||
    domain === 'example.com' ||
    domain.endsWith('.example.com') ||
    domain === 'example.org' ||
    domain.endsWith('.example.org') ||
    domain === 'test' ||
    domain.endsWith('.test') ||
    domain === 'invalid' ||
    domain.endsWith('.invalid') ||
    domain === 'localhost' ||
    domain.endsWith('.localhost')
  );
}

export type EmailProvider = 'smtp' | 'brevo_api';

export function parseEmailFrom(from?: string): { name?: string; email: string } {
  const raw = (from && from.trim()) || DEFAULT_EMAIL_FROM;
  const match = raw.match(/^(.+?)\s*<([^<>@\s]+@[^<>@\s]+)>$/);
  if (match) {
    const name = match[1].trim().replace(/^["']|["']$/g, '').trim();
    const email = match[2].trim();
    return name ? { name, email } : { email };
  }
  return { email: raw };
}

export function sanitizeEmailLogMessage(
  raw: string,
  secrets: Array<string | undefined> = []
): string {
  let msg = raw || 'Unknown error';

  for (const secret of secrets) {
    if (secret && secret.trim().length > 0) {
      msg = msg.split(secret).join('[redacted]');
    }
  }

  msg = msg
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[redacted-email]')
    .replace(/token=[^\s&"']+/gi, 'token=[redacted]')
    .replace(/https?:\/\/[^\s"']+/gi, '[redacted-url]')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (msg.length > 200) {
    return `${msg.slice(0, 197)}...`;
  }
  return msg;
}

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
  private providerOverride: EmailProvider | null = null;
  private brevoApiKeyOverride: string | undefined = undefined;
  private hasBrevoOverride = false;
  private emailFromOverride: string | undefined = undefined;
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

  private getActiveProvider(): EmailProvider {
    return this.providerOverride ?? env.EMAIL_PROVIDER;
  }

  private getActiveBrevoApiKey(): string | undefined {
    return this.hasBrevoOverride ? this.brevoApiKeyOverride : env.BREVO_API_KEY;
  }

  private getActiveEmailFrom(): string {
    return this.emailFromOverride ?? env.EMAIL_FROM ?? DEFAULT_EMAIL_FROM;
  }

  /**
   * Logs one diagnostic startup line with the active provider and whether credentials are set.
   */
  logConfig(): void {
    const provider = this.getActiveProvider();
    const credentialsSet =
      provider === 'brevo_api'
        ? Boolean(this.getActiveBrevoApiKey())
        : Boolean(this.transporter || (env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS));
    console.log(`[email] config provider=${provider} credentialsSet=${credentialsSet}`);
  }

  /**
   * Allows tests to inject a mock transporter or clear it to test console fallback.
   */
  setTransporterForTesting(transporter: Transporter | null): void {
    this.transporter = transporter;
  }

  /**
   * Allows tests to override email provider / Brevo API key / sender without mutating process env.
   */
  setConfigForTesting(
    config: { provider?: EmailProvider; brevoApiKey?: string; emailFrom?: string } | null
  ): void {
    if (!config) {
      this.providerOverride = null;
      this.brevoApiKeyOverride = undefined;
      this.hasBrevoOverride = false;
      this.emailFromOverride = undefined;
      return;
    }
    this.providerOverride = config.provider ?? null;
    if ('brevoApiKey' in config) {
      this.brevoApiKeyOverride = config.brevoApiKey;
      this.hasBrevoOverride = true;
    }
    if ('emailFrom' in config) {
      this.emailFromOverride = config.emailFrom;
    }
  }

  private async sendViaBrevoApi(
    params: {
      to: string;
      subject: string;
      text: string;
      html?: string;
      apiKey: string;
      from: string;
    },
    timeoutMs: number
  ): Promise<void> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    if (typeof timer.unref === 'function') timer.unref();

    try {
      const response = await fetch(BREVO_API_URL, {
        method: 'POST',
        headers: {
          'api-key': params.apiKey,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          sender: parseEmailFrom(params.from),
          to: [{ email: params.to }],
          subject: params.subject,
          textContent: params.text,
          ...(params.html ? { htmlContent: params.html } : {}),
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        let detail = response.statusText || 'Brevo API error';
        try {
          const textBody = await response.text();
          if (textBody) {
            detail = textBody;
          }
        } catch {
          // Ignore body read error
        }
        const err = new Error(`HTTP ${response.status}: ${detail}`) as Error & { code?: string };
        err.code = `HTTP_${response.status}`;
        throw err;
      }
    } catch (err: unknown) {
      if ((err as { name?: string })?.name === 'AbortError') {
        const timeoutErr = new Error('BREVO_API_TIMEOUT') as Error & { code?: string };
        timeoutErr.code = 'ETIMEDOUT';
        throw timeoutErr;
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * Sends an email with timeout and up to 2 retries with exponential backoff.
   * Falls back to server console output in development/test when provider credentials are not configured.
   * Failures are logged without email addresses, tokens, passwords, or API keys and never break the main action.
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

    // Never send real emails to demo accounts (isDemo=true) or reserved/fake domains
    const normalizedTo = to.trim().toLowerCase();
    let isDemoRecipient = false;
    if (mongoose.connection.readyState === 1 && mongoose.connection.db) {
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
      console.log(`[email] skipped template=${template} reason=demo_account`);
      return true;
    }
    if (isReservedOrFakeEmailDomain(normalizedTo)) {
      console.log(`[email] skipped template=${template} reason=reserved_domain`);
      return true;
    }

    const provider = this.getActiveProvider();
    const brevoApiKey = this.getActiveBrevoApiKey();
    const emailFrom = this.getActiveEmailFrom();
    const hasProviderCredentials =
      provider === 'brevo_api' ? Boolean(brevoApiKey) : Boolean(this.transporter);
    const target = provider === 'brevo_api' ? 'api.brevo.com' : env.SMTP_HOST || 'smtp';

    if (!hasProviderCredentials) {
      if (env.NODE_ENV === 'development' || env.NODE_ENV === 'test') {
        console.log(`[email] skipped template=${template} reason=dev_console`);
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
      console.error(
        `[email] failed template=${template} provider=${provider} target=${target} reason=CREDENTIALS_MISSING`
      );
      return false;
    }

    console.log(`[email] queued template=${template} provider=${provider} target=${target}`);

    const secretsToStrip = [to, link, env.SMTP_USER, env.SMTP_PASS, brevoApiKey];
    const maxAttempts = 3; // initial attempt + up to 2 retries

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        if (provider === 'brevo_api') {
          await this.sendViaBrevoApi(
            { to, subject, text, html, apiKey: brevoApiKey!, from: emailFrom },
            timeoutMs
          );
        } else {
          await Promise.race([
            this.transporter!.sendMail({
              from: emailFrom,
              to,
              subject,
              text,
              ...(html ? { html } : {}),
            }),
            new Promise<never>((_, reject) => {
              const timer = setTimeout(() => {
                const timeoutErr = new Error('SMTP_TIMEOUT') as Error & { code?: string };
                timeoutErr.code = 'ETIMEDOUT';
                reject(timeoutErr);
              }, timeoutMs);
              if (typeof timer.unref === 'function') timer.unref();
            }),
          ]);
        }

        console.log(
          `[email] template=${template} provider=${provider} target=${target} attempt=${attempt}/${maxAttempts} outcome=accepted`
        );
        return true;
      } catch (err: unknown) {
        const errObj = err as { code?: string; responseCode?: number; message?: string };
        const errCode = String(errObj?.responseCode || errObj?.code || 'SEND_ERROR');
        const safeMsg = sanitizeEmailLogMessage(errObj?.message || errCode, secretsToStrip);

        console.warn(
          `[email] template=${template} provider=${provider} target=${target} attempt=${attempt}/${maxAttempts} outcome=error code=${errCode} message=${safeMsg}`
        );

        if (attempt < maxAttempts) {
          const delay = backoffMs * attempt;
          await new Promise((r) => setTimeout(r, delay));
          continue;
        }

        console.error(
          `[email] failed template=${template} provider=${provider} target=${target} attempts=${maxAttempts} reason=${errCode}:${safeMsg}`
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

This verification link is valid for 24 hours and can only be used once.

If you did not register for an account, please disregard this email.

Warm regards,
MedConsults Clinic Team
Bandra West, Mumbai`;

    const html = wrapSimpleHtml('Verify your email', [
      `Dear ${escapeHtml(name)},`,
      'Thank you for registering with MedConsults Clinic.',
      `Please verify your email address by opening this link:<br><a href="${escapeHtml(link)}" style="color:#0D3B3E;">${escapeHtml(link)}</a>`,
      'This verification link is valid for 24 hours and can only be used once.',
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
