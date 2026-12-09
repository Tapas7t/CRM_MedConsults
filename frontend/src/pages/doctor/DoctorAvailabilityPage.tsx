import { useState, useEffect, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, getApiError } from '../../lib/api';
import { useDocumentMeta } from '../../lib/seo';
import {
  formatKolkataDate,
  getTodayKolkataString,
  getTomorrowKolkataString,
} from '../../lib/date';
import { PageHeader } from '../../components/ui/PageHeader';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import { Skeleton } from '../../components/ui/Skeleton';
import { Icon } from '../../components/ui/Icon';
import { useToast } from '../../components/ui/Toast';
import type {
  DoctorProfile,
  DoctorWeeklyAvailabilityDay,
  DoctorBlockedDate,
  ApiSuccessResponse,
} from '../../types';

interface TimeSession {
  start: string;
  end: string;
}

interface DayEditorState {
  dayOfWeek: number;
  name: string;
  enabled: boolean;
  sessions: TimeSession[];
  error?: string;
}

const DAYS_META: { dayOfWeek: number; name: string }[] = [
  { dayOfWeek: 1, name: 'Monday' },
  { dayOfWeek: 2, name: 'Tuesday' },
  { dayOfWeek: 3, name: 'Wednesday' },
  { dayOfWeek: 4, name: 'Thursday' },
  { dayOfWeek: 5, name: 'Friday' },
  { dayOfWeek: 6, name: 'Saturday' },
  { dayOfWeek: 0, name: 'Sunday' },
];

export function DoctorAvailabilityPage() {
  useDocumentMeta(
    'Doctor Availability & Hours',
    'Configure weekly consultation timetable, slot durations, and planned clinical leave.'
  );

  const queryClient = useQueryClient();
  const { success: showToastSuccess, error: showToastError } = useToast();
  const todayKolkata = getTodayKolkataString();
  const tomorrowKolkata = getTomorrowKolkataString();

  // 1. Fetch current doctor profile
  const { data: doctorProfile, isLoading } = useQuery({
    queryKey: ['doctor-me'],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<DoctorProfile | { doctor: DoctorProfile }>>('/doctors/me');
      const payload = res.data.data;
      return 'doctor' in payload ? payload.doctor : payload;
    },
  });

  // Editor states
  const [slotMinutes, setSlotMinutes] = useState<10 | 15 | 20 | 30>(15);
  const [days, setDays] = useState<DayEditorState[]>(() =>
    DAYS_META.map((d) => ({
      ...d,
      enabled: d.dayOfWeek >= 1 && d.dayOfWeek <= 5,
      sessions: [{ start: '09:00', end: '13:00' }, { start: '16:00', end: '19:00' }],
    }))
  );
  const [blockedDates, setBlockedDates] = useState<DoctorBlockedDate[]>([]);
  const [isDirty, setIsDirty] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  // Copy modal state
  const [copySourceDay, setCopySourceDay] = useState<DayEditorState | null>(null);
  const [copyTargetDays, setCopyTargetDays] = useState<number[]>([]);

  // Blocked date modal state
  const [addBlockedOpen, setAddBlockedOpen] = useState(false);
  const [newBlockedDate, setNewBlockedDate] = useState(tomorrowKolkata);
  const [newBlockedReason, setNewBlockedReason] = useState('');
  const [blockedToDelete, setBlockedToDelete] = useState<DoctorBlockedDate | null>(null);

  // Preview state
  const [previewDate, setPreviewDate] = useState(tomorrowKolkata);

  // Initialize from fetched profile
  const [prevDoctorProfile, setPrevDoctorProfile] = useState<typeof doctorProfile>(undefined);
  if (doctorProfile && doctorProfile !== prevDoctorProfile) {
    setPrevDoctorProfile(doctorProfile);
    if (doctorProfile.slotMinutes) {
      setSlotMinutes(doctorProfile.slotMinutes as 10 | 15 | 20 | 30);
    }

    const availMap = new Map<number, TimeSession[]>();
    if (doctorProfile.weeklyAvailability) {
      doctorProfile.weeklyAvailability.forEach((w) => {
        availMap.set(w.dayOfWeek, w.slots);
      });
    }

    setDays(
      DAYS_META.map((meta) => {
        const existing = availMap.get(meta.dayOfWeek);
        const hasExisting = Boolean(existing && existing.length > 0);
        return {
          ...meta,
          enabled: hasExisting,
          sessions: hasExisting
            ? [...existing!]
            : [{ start: '09:00', end: '13:00' }],
        };
      })
    );

    if (doctorProfile.blockedDates) {
      setBlockedDates(
        doctorProfile.blockedDates.map((b) => ({
          date: new Intl.DateTimeFormat('en-CA', {
            timeZone: 'Asia/Kolkata',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
          }).format(new Date(b.date)),
          reason: b.reason || 'Leave',
        }))
      );
    }

    setIsDirty(false);
  }

  // Unsaved changes protection
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  // Client Validation for sessions
  const validateDaySessions = (sessions: TimeSession[]): string | undefined => {
    for (const s of sessions) {
      if (!s.start || !s.end) return 'Start and end time are required';
      if (s.start >= s.end) return `Start time (${s.start}) must be before end time (${s.end})`;
    }

    const sorted = [...sessions].sort((a, b) => a.start.localeCompare(b.start));
    for (let i = 0; i < sorted.length - 1; i++) {
      if (sorted[i].end > sorted[i + 1].start) {
        return `Sessions overlap: ${sorted[i].start}-${sorted[i].end} and ${sorted[i + 1].start}-${sorted[i + 1].end}`;
      }
    }
    return undefined;
  };

  const hasAnyValidationError = useMemo(() => {
    return days.some((d) => d.enabled && validateDaySessions(d.sessions) !== undefined);
  }, [days]);

  // Day mutation helpers
  const handleToggleDay = (dayOfWeek: number) => {
    setIsDirty(true);
    setDays((prev) =>
      prev.map((d) =>
        d.dayOfWeek === dayOfWeek
          ? {
              ...d,
              enabled: !d.enabled,
              error: !d.enabled ? validateDaySessions(d.sessions) : undefined,
            }
          : d
      )
    );
  };

  const handleAddSession = (dayOfWeek: number) => {
    setIsDirty(true);
    setDays((prev) =>
      prev.map((d) => {
        if (d.dayOfWeek !== dayOfWeek) return d;
        const newSessions = [...d.sessions, { start: '14:00', end: '18:00' }];
        return {
          ...d,
          sessions: newSessions,
          error: validateDaySessions(newSessions),
        };
      })
    );
  };

  const handleRemoveSession = (dayOfWeek: number, index: number) => {
    setIsDirty(true);
    setDays((prev) =>
      prev.map((d) => {
        if (d.dayOfWeek !== dayOfWeek) return d;
        const newSessions = d.sessions.filter((_, i) => i !== index);
        return {
          ...d,
          sessions: newSessions,
          error: validateDaySessions(newSessions),
        };
      })
    );
  };

  const handleSessionChange = (
    dayOfWeek: number,
    index: number,
    field: 'start' | 'end',
    val: string
  ) => {
    setIsDirty(true);
    setDays((prev) =>
      prev.map((d) => {
        if (d.dayOfWeek !== dayOfWeek) return d;
        const newSessions = d.sessions.map((s, i) => (i === index ? { ...s, [field]: val } : s));
        return {
          ...d,
          sessions: newSessions,
          error: validateDaySessions(newSessions),
        };
      })
    );
  };

  // Copy day handler
  const handleCopyDay = () => {
    if (!copySourceDay) return;
    setIsDirty(true);
    setDays((prev) =>
      prev.map((d) => {
        if (copyTargetDays.includes(d.dayOfWeek)) {
          const clonedSessions = copySourceDay.sessions.map((s) => ({ ...s }));
          return {
            ...d,
            enabled: true,
            sessions: clonedSessions,
            error: validateDaySessions(clonedSessions),
          };
        }
        return d;
      })
    );
    setCopySourceDay(null);
    setCopyTargetDays([]);
  };

  // Blocked dates handlers
  const handleAddBlockedDate = () => {
    if (!newBlockedDate) return;
    setIsDirty(true);
    setBlockedDates((prev) => [
      ...prev.filter((b) => b.date !== newBlockedDate),
      { date: newBlockedDate, reason: newBlockedReason.trim() || 'Scheduled Leave' },
    ]);
    setAddBlockedOpen(false);
    setNewBlockedReason('');
  };

  const handleRemoveBlockedDate = () => {
    if (!blockedToDelete) return;
    setIsDirty(true);
    setBlockedDates((prev) => prev.filter((b) => b.date !== blockedToDelete.date));
    setBlockedToDelete(null);
  };

  // Save Mutation via PUT /doctors/me/availability
  const saveMutation = useMutation({
    mutationFn: async () => {
      setApiError(null);
      const weeklyAvailability: DoctorWeeklyAvailabilityDay[] = days
        .filter((d) => d.enabled && d.sessions.length > 0)
        .map((d) => ({
          dayOfWeek: d.dayOfWeek,
          slots: d.sessions,
        }));

      const payload = {
        slotMinutes,
        weeklyAvailability,
        blockedDates: blockedDates.map((b) => ({
          date: new Date(`${b.date}T00:00:00+05:30`),
          reason: b.reason,
        })),
      };

      const res = await api.put<ApiSuccessResponse<{ doctor: DoctorProfile }>>(
        '/doctors/me/availability',
        payload
      );
      return res.data.data.doctor;
    },
    onSuccess: () => {
      setIsDirty(false);
      showToastSuccess('Availability updated', 'Your consultation schedule has been updated.');
      queryClient.invalidateQueries({ queryKey: ['doctor-me'] });
      queryClient.invalidateQueries({ queryKey: ['doctor-calendar-appointments'] });
    },
    onError: (err: unknown) => {
      const apiErr = getApiError(err);
      setApiError(apiErr.message);
      showToastError('Save failed', apiErr.message);
    },
  });

  // Slot Preview Generator for previewDate
  const previewSlots = useMemo(() => {
    if (!previewDate) return { isBlocked: false, isOffDuty: false, slots: [] };

    // Check if preview date is blocked
    const isBlocked = blockedDates.some((b) => b.date === previewDate);
    if (isBlocked) {
      return { isBlocked: true, isOffDuty: false, slots: [] };
    }

    const d = new Date(`${previewDate}T12:00:00+05:30`);
    const dayOfWeek = d.getDay();
    const dayConfig = days.find((item) => item.dayOfWeek === dayOfWeek);

    if (!dayConfig || !dayConfig.enabled || dayConfig.sessions.length === 0) {
      return { isBlocked: false, isOffDuty: true, slots: [] };
    }

    const slots: { time: string; duration: number }[] = [];
    const duration = slotMinutes;

    for (const session of dayConfig.sessions) {
      const [h1, m1] = session.start.split(':').map(Number);
      const [h2, m2] = session.end.split(':').map(Number);

      let cur = h1 * 60 + m1;
      const end = h2 * 60 + m2;

      while (cur + duration <= end) {
        const next = cur + duration;
        const hStr = String(Math.floor(cur / 60)).padStart(2, '0');
        const mStr = String(cur % 60).padStart(2, '0');
        const hNext = String(Math.floor(next / 60)).padStart(2, '0');
        const mNext = String(next % 60).padStart(2, '0');

        slots.push({
          time: `${hStr}:${mStr} – ${hNext}:${mNext}`,
          duration,
        });

        cur = next;
      }
    }

    return { isBlocked: false, isOffDuty: false, slots };
  }, [previewDate, blockedDates, days, slotMinutes]);

  return (
    <div className="flex flex-col gap-8 pb-16">
      {/* Page Header with Save CTA */}
      <PageHeader
        title="Availability"
        subtitle="Configure your recurring consultation sessions, consultation slot length, and planned leaves."
        breadcrumbs={[
          { label: 'Doctor', href: '/doctor' },
          { label: 'Availability' },
        ]}
        actions={
          <div className="flex items-center gap-3">
            {isDirty && (
              <span className="text-xs text-amber-700 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-xl font-medium hidden sm:inline-block animate-fadeIn">
                Unsaved modifications
              </span>
            )}
            <Button
              variant="primary"
              onClick={() => saveMutation.mutate()}
              isLoading={saveMutation.isPending}
              disabled={hasAnyValidationError || !isDirty}
              data-testid="save-availability-btn"
            >
              <Icon name="save" size="sm" />
              <span>Save Schedule</span>
            </Button>
          </div>
        }
      />

      {/* API Error Alert Banner */}
      {apiError && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2">
            <Icon name="error" size="md" className="text-rose-600 shrink-0" />
            <span className="font-medium">{apiError}</span>
          </div>
          <button
            type="button"
            onClick={() => setApiError(null)}
            className="p-1 text-rose-600 hover:text-rose-800"
          >
            <Icon name="close" size="sm" />
          </button>
        </div>
      )}

      {/* 1. Slot Length Configuration */}
      <Card className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-bold font-headline text-on-surface uppercase tracking-wider">
            Consultation Slot Length
          </h2>
          <p className="text-xs text-on-surface-variant mt-0.5">
            Default duration reserved per patient appointment for timetable calculation.
          </p>
        </div>

        <div className="flex items-center gap-2" role="radiogroup" aria-label="Slot duration">
          {[10, 15, 20, 30].map((dur) => (
            <button
              key={dur}
              type="button"
              role="radio"
              aria-checked={slotMinutes === dur}
              onClick={() => {
                setIsDirty(true);
                setSlotMinutes(dur as 10 | 15 | 20 | 30);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                slotMinutes === dur
                  ? 'bg-primary text-white border-primary shadow-sm'
                  : 'bg-white text-on-surface-variant border-teal-200/60 hover:bg-teal-50'
              }`}
            >
              {dur} min
            </button>
          ))}
        </div>
      </Card>

      {/* 2. Weekly Schedule Editor */}
      <Card className="p-6 flex flex-col gap-6">
        <div>
          <h2 className="text-base font-bold font-headline text-on-surface">
            Weekly Consultation Sessions
          </h2>
          <p className="text-xs text-on-surface-variant mt-0.5">
            Configure consultation intervals for each day of the week. Times are in 24h format (Asia/Kolkata).
          </p>
        </div>

        {isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-20 w-full rounded-2xl" />
            <Skeleton className="h-20 w-full rounded-2xl" />
            <Skeleton className="h-20 w-full rounded-2xl" />
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {days.map((d) => (
              <div
                key={d.dayOfWeek}
                data-testid={`day-row-${d.dayOfWeek}`}
                className={`p-4 rounded-2xl border transition-all flex flex-col gap-3 ${
                  d.enabled
                    ? 'bg-white border-teal-200/80 shadow-xs'
                    : 'bg-slate-50/70 border-slate-200 opacity-60'
                }`}
              >
                {/* Day Header Row */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      id={`day-toggle-${d.dayOfWeek}`}
                      checked={d.enabled}
                      onChange={() => handleToggleDay(d.dayOfWeek)}
                      className="w-4 h-4 text-secondary rounded border-teal-300 focus:ring-teal-400 cursor-pointer"
                    />
                    <label
                      htmlFor={`day-toggle-${d.dayOfWeek}`}
                      className="font-bold text-sm text-on-surface cursor-pointer"
                    >
                      {d.name}
                    </label>
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                        d.enabled
                          ? 'bg-teal-100 text-teal-800'
                          : 'bg-slate-200 text-on-surface-variant'
                      }`}
                    >
                      {d.enabled ? 'Available' : 'Unavailable'}
                    </span>
                  </div>

                  {d.enabled && (
                    <div className="flex items-center gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setCopySourceDay(d);
                          setCopyTargetDays(
                            DAYS_META.filter((m) => m.dayOfWeek !== d.dayOfWeek).map(
                              (m) => m.dayOfWeek
                            )
                          );
                        }}
                        className="text-xs text-teal-700 hover:text-primary"
                      >
                        <Icon name="content_copy" size="xs" />
                        <span>Copy to days</span>
                      </Button>

                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleAddSession(d.dayOfWeek)}
                        className="text-xs"
                      >
                        <Icon name="add" size="xs" />
                        <span>Add Session</span>
                      </Button>
                    </div>
                  )}
                </div>

                {/* Sessions list */}
                {d.enabled && (
                  <div className="flex flex-col gap-2 pt-2 border-t border-slate-100">
                    {d.sessions.map((sess, idx) => (
                      <div
                        key={idx}
                        className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs"
                      >
                        <span className="text-on-surface-variant font-medium w-16">
                          Session {idx + 1}:
                        </span>
                        <div className="flex items-center gap-2">
                          <input
                            type="time"
                            value={sess.start}
                            onChange={(e) =>
                              handleSessionChange(d.dayOfWeek, idx, 'start', e.target.value)
                            }
                            className="px-2.5 py-1.5 rounded-lg border border-teal-200/80 bg-white font-mono text-xs focus:ring-2 focus:ring-teal-400 outline-none"
                            aria-label={`${d.name} Session ${idx + 1} Start`}
                          />
                          <span className="text-on-surface-variant">to</span>
                          <input
                            type="time"
                            value={sess.end}
                            onChange={(e) =>
                              handleSessionChange(d.dayOfWeek, idx, 'end', e.target.value)
                            }
                            className="px-2.5 py-1.5 rounded-lg border border-teal-200/80 bg-white font-mono text-xs focus:ring-2 focus:ring-teal-400 outline-none"
                            aria-label={`${d.name} Session ${idx + 1} End`}
                          />
                        </div>

                        {d.sessions.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveSession(d.dayOfWeek, idx)}
                            className="p-1 text-on-surface-variant hover:text-rose-700 rounded-md transition-colors"
                            aria-label={`Remove session ${idx + 1}`}
                          >
                            <Icon name="delete" size="sm" />
                          </button>
                        )}
                      </div>
                    ))}

                    {d.error && (
                      <p className="text-xs text-rose-600 font-medium flex items-center gap-1 mt-1">
                        <Icon name="error" size="xs" />
                        <span>{d.error}</span>
                      </p>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* 3. Blocked Dates & Leave Management */}
      <Card className="p-6 flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold font-headline text-on-surface">
              Blocked Dates & Planned Leave
            </h2>
            <p className="text-xs text-on-surface-variant mt-0.5">
              Dates when consultations are suspended for conferences, vacations, or clinic maintenance.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setAddBlockedOpen(true)}
            data-testid="add-blocked-date-btn"
          >
            <Icon name="add" size="sm" />
            <span>Add Leave Date</span>
          </Button>
        </div>

        {blockedDates.length === 0 ? (
          <p className="text-xs text-on-surface-variant py-4 text-center italic">
            No planned leave dates scheduled.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {blockedDates.map((b) => (
              <div
                key={b.date}
                className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2"
              >
                <div className="flex flex-col min-w-0">
                  <span className="font-bold text-xs text-on-surface">
                    {formatKolkataDate(new Date(`${b.date}T12:00:00+05:30`))}
                  </span>
                  <span className="text-[11px] text-on-surface-variant truncate">
                    {b.reason || 'Doctor Leave'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setBlockedToDelete(b)}
                  className="p-1.5 text-on-surface-variant hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors"
                  aria-label={`Remove leave on ${b.date}`}
                >
                  <Icon name="delete" size="sm" />
                </button>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* 4. Slot Generation Preview */}
      <Card className="p-6 flex flex-col gap-4 bg-teal-50/20 border-teal-200/60">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold font-headline text-on-surface uppercase tracking-wider">
              Slot Generation Preview
            </h2>
            <p className="text-xs text-on-surface-variant mt-0.5">
              Verify bookable slots generated by your active session rules.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="preview-date" className="text-xs font-semibold text-on-surface-variant">
              Preview Date:
            </label>
            <input
              id="preview-date"
              type="date"
              min={todayKolkata}
              value={previewDate}
              onChange={(e) => setPreviewDate(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-teal-200 bg-white text-xs font-medium focus:ring-2 focus:ring-teal-400 outline-none"
            />
          </div>
        </div>

        <div className="pt-2">
          {previewSlots.isBlocked ? (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 text-center font-medium">
              This date is marked as planned leave. Zero slots will be open for patient booking.
            </div>
          ) : previewSlots.isOffDuty ? (
            <div className="p-4 rounded-xl bg-slate-100 border border-slate-200 text-xs text-on-surface-variant text-center font-medium">
              Day marked as off-duty in your weekly timetable. No slots generated.
            </div>
          ) : previewSlots.slots.length === 0 ? (
            <div className="p-4 rounded-xl bg-slate-100 border border-slate-200 text-xs text-on-surface-variant text-center">
              No slots available based on current session configurations.
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold text-teal-800">
                {previewSlots.slots.length} bookable slots generated ({slotMinutes} min each):
              </span>
              <div className="flex flex-wrap gap-2 max-h-48 overflow-y-auto p-1">
                {previewSlots.slots.map((s, idx) => (
                  <span
                    key={idx}
                    className="px-2.5 py-1 rounded-lg bg-white border border-teal-200 text-primary font-mono text-xs shadow-xs"
                  >
                    {s.time}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </Card>

      {/* Copy Day Modal */}
      <Modal
        isOpen={Boolean(copySourceDay)}
        onClose={() => setCopySourceDay(null)}
        title={`Copy ${copySourceDay?.name} Sessions`}
        description="Select the days you want to replicate these consultation hours to:"
        footer={
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => setCopySourceDay(null)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={copyTargetDays.length === 0}
              onClick={handleCopyDay}
            >
              Apply to {copyTargetDays.length} Days
            </Button>
          </div>
        }
      >
        <div className="grid grid-cols-2 gap-3 py-2">
          {DAYS_META.filter((m) => m.dayOfWeek !== copySourceDay?.dayOfWeek).map((m) => {
            const isSelected = copyTargetDays.includes(m.dayOfWeek);
            return (
              <button
                key={m.dayOfWeek}
                type="button"
                onClick={() =>
                  setCopyTargetDays((prev) =>
                    isSelected ? prev.filter((id) => id !== m.dayOfWeek) : [...prev, m.dayOfWeek]
                  )
                }
                className={`p-3 rounded-xl border text-left flex items-center justify-between text-xs font-medium cursor-pointer transition-colors ${
                  isSelected
                    ? 'bg-teal-50 border-teal-300 text-teal-900 font-bold'
                    : 'bg-white border-slate-200 text-on-surface-variant hover:bg-slate-50'
                }`}
              >
                <span>{m.name}</span>
                <Icon
                  name={isSelected ? 'check_box' : 'check_box_outline_blank'}
                  size="md"
                  className={isSelected ? 'text-teal-700' : 'text-slate-300'}
                />
              </button>
            );
          })}
        </div>
      </Modal>

      {/* Add Blocked Date Modal */}
      <Modal
        isOpen={addBlockedOpen}
        onClose={() => setAddBlockedOpen(false)}
        title="Schedule Planned Leave"
        description="Register an off-duty date to prevent patient appointment bookings:"
        footer={
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => setAddBlockedOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={!newBlockedDate}
              onClick={handleAddBlockedDate}
            >
              Add Leave Date
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-4 py-2">
          <div>
            <label className="text-xs font-bold text-on-surface block mb-1">
              Select Date *
            </label>
            <input
              type="date"
              min={todayKolkata}
              value={newBlockedDate}
              onChange={(e) => setNewBlockedDate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-teal-200 text-sm focus:ring-2 focus:ring-teal-400 outline-none"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-on-surface block mb-1">
              Reason (Optional)
            </label>
            <Input
              placeholder="e.g. Medical conference, personal leave"
              value={newBlockedReason}
              onChange={(e) => setNewBlockedReason(e.target.value)}
            />
          </div>
        </div>
      </Modal>

      {/* Confirm Remove Blocked Date Modal */}
      <ConfirmModal
        isOpen={Boolean(blockedToDelete)}
        onClose={() => setBlockedToDelete(null)}
        onConfirm={handleRemoveBlockedDate}
        title="Remove Planned Leave?"
        description={`Are you sure you want to remove leave for ${blockedToDelete ? formatKolkataDate(new Date(`${blockedToDelete.date}T12:00:00+05:30`)) : ''}? Patient bookings will become available according to your regular timetable.`}
        confirmLabel="Remove Leave"
        confirmVariant="danger"
      />
    </div>
  );
}
