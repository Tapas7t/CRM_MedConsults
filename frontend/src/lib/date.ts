/**
 * Date and Time utilities for Asia/Kolkata timezone.
 * MedConsults CRM operates strictly in Asia/Kolkata (UTC+05:30).
 */

export function getTodayKolkataString(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function formatKolkataDate(
  dateInput: string | Date | number,
  options: Intl.DateTimeFormatOptions = {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }
): string {
  try {
    const d = typeof dateInput === 'string' || typeof dateInput === 'number' ? new Date(dateInput) : dateInput;
    if (isNaN(d.getTime())) return String(dateInput);
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      ...options,
    }).format(d);
  } catch {
    return String(dateInput);
  }
}

export function formatKolkataTime(dateInput: string | Date | number): string {
  try {
    const d = typeof dateInput === 'string' || typeof dateInput === 'number' ? new Date(dateInput) : dateInput;
    if (isNaN(d.getTime())) return '';
    return new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Kolkata',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(d);
  } catch {
    return '';
  }
}

export function getKolkataHour(dateInput: string | Date | number): number {
  try {
    const d = typeof dateInput === 'string' || typeof dateInput === 'number' ? new Date(dateInput) : dateInput;
    if (isNaN(d.getTime())) return 12;
    const hourStr = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Kolkata',
      hour: 'numeric',
      hour12: false,
    }).format(d);
    return parseInt(hourStr, 10);
  } catch {
    return 12;
  }
}

/**
 * Returns the date string 'YYYY-MM-DD' offset by `days` from the base date in Asia/Kolkata timezone.
 */
export function getKolkataOffsetDateString(days: number, baseDateInput?: Date | string): string {
  let baseDate: Date;
  if (!baseDateInput) {
    baseDate = new Date();
  } else if (typeof baseDateInput === 'string') {
    baseDate = new Date(`${baseDateInput}T12:00:00+05:30`);
  } else {
    baseDate = new Date(baseDateInput.getTime());
  }
  const targetDate = new Date(baseDate.getTime() + days * 24 * 60 * 60 * 1000);
  return getTodayKolkataString(targetDate);
}

/**
 * Returns tomorrow's 'YYYY-MM-DD' string in Asia/Kolkata timezone.
 */
export function getTomorrowKolkataString(baseDate?: Date | string): string {
  return getKolkataOffsetDateString(1, baseDate);
}

/**
 * Returns start and end UTC ISO strings for a YYYY-MM-DD date in Asia/Kolkata timezone (UTC+05:30).
 */
export function getKolkataDayBoundsUtc(dateStr: string): { startUtc: string; endUtc: string } {
  const startUtc = new Date(`${dateStr}T00:00:00+05:30`).toISOString();
  const endUtc = new Date(`${dateStr}T23:59:59.999+05:30`).toISOString();
  return { startUtc, endUtc };
}

/**
 * Returns the 7 consecutive day strings starting from startDateStr in Asia/Kolkata timezone.
 */
export function getKolkataWeekDays(startDateStr: string): string[] {
  return [0, 1, 2, 3, 4, 5, 6].map((offset) => getKolkataOffsetDateString(offset, startDateStr));
}

/**
 * Returns week bounds (from start of day 0 to end of day 6) for 7 days starting from startDateStr in Asia/Kolkata.
 */
export function getKolkataWeekBoundsUtc(startDateStr: string): { fromUtc: string; toUtc: string; days: string[] } {
  const days = getKolkataWeekDays(startDateStr);
  const fromUtc = getKolkataDayBoundsUtc(days[0]).startUtc;
  const toUtc = getKolkataDayBoundsUtc(days[6]).endUtc;
  return { fromUtc, toUtc, days };
}

/**
 * Formats a day header for the week view: e.g. "Sun 22 Nov - 3 appointments"
 */
export function formatKolkataDayHeader(dateStr: string, count: number): string {
  const formatted = formatKolkataDate(`${dateStr}T12:00:00+05:30`, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).replace(',', '');
  const noun = count === 1 ? 'appointment' : 'appointments';
  return `${formatted} - ${count} ${noun}`;
}

export function getRelativeTime(dateInput: string | Date | number): string {
  try {
    const d = typeof dateInput === 'string' || typeof dateInput === 'number' ? new Date(dateInput) : dateInput;
    const now = Date.now();
    const diffMs = now - d.getTime();
    const diffSec = Math.floor(diffMs / 1000);
    const diffMin = Math.floor(diffSec / 60);
    const diffHours = Math.floor(diffMin / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffSec < 60) return 'Just now';
    if (diffMin < 60) return `${diffMin}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays}d ago`;
    return formatKolkataDate(d, { day: 'numeric', month: 'short' });
  } catch {
    return '';
  }
}

export interface CalendarEventPayload {
  title: string;
  description: string;
  location: string;
  startTime: Date;
  endTime: Date;
  uid: string;
}

/**
 * Generates an RFC 5545 iCalendar (.ics) string and triggers a browser file download.
 */
export function downloadCalendarIcs(event: CalendarEventPayload, filename = 'appointment.ics'): void {
  const pad = (n: number) => String(n).padStart(2, '0');
  const formatUtcIso = (d: Date) => {
    return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
  };

  const icsLines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//MedConsults Clinic//OPD Appointment//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${event.uid}@medconsults.clinic`,
    `DTSTAMP:${formatUtcIso(new Date())}`,
    `DTSTART:${formatUtcIso(event.startTime)}`,
    `DTEND:${formatUtcIso(event.endTime)}`,
    `SUMMARY:${event.title.replace(/\n/g, ' ')}`,
    `DESCRIPTION:${event.description.replace(/\n/g, '\\n')}`,
    `LOCATION:${event.location.replace(/\n/g, ', ')}`,
    'STATUS:CONFIRMED',
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  const icsContent = icsLines.join('\r\n');
  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
