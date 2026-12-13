import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, getApiError } from '../../lib/api';
import { useDocumentMeta } from '../../lib/seo';
import {
  formatKolkataDate,
  formatKolkataTime,
  getTodayKolkataString,
  getKolkataDayBoundsUtc,
} from '../../lib/date';
import { formatAppointmentStatus } from '../../lib/labels';
import { PageHeader } from '../../components/ui/PageHeader';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Tabs } from '../../components/ui/Tabs';
import { Skeleton } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import { StatusChip, getAppointmentStatusVariant } from '../../components/ui/StatusChip';
import { Drawer } from '../../components/ui/Drawer';
import { Icon } from '../../components/ui/Icon';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import type {
  DoctorProfile,
  Appointment,
  ApiSuccessResponse,
} from '../../types';

type CalendarView = 'week' | 'day' | 'month' | 'agenda';

export function DoctorCalendarPage() {
  useDocumentMeta(
    'Doctor Appointments Calendar',
    'Manage your daily and weekly consultation timetable, room bookings, and patient arrivals.'
  );

  const queryClient = useQueryClient();
  const todayKolkata = getTodayKolkataString();

  // Calendar navigation state
  const [currentDateStr, setCurrentDateStr] = useState(todayKolkata);
  const [view, setView] = useState<CalendarView>('week');
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmNoShowApt, setConfirmNoShowApt] = useState<Appointment | null>(null);

  // 1. Fetch current doctor profile (for availability and blocked dates)
  const { data: doctorProfile } = useQuery({
    queryKey: ['doctor-me'],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<DoctorProfile | { doctor: DoctorProfile }>>('/doctors/me');
      const payload = res.data.data;
      return 'doctor' in payload ? payload.doctor : payload;
    },
  });

  const doctorId = doctorProfile?._id;

  // Compute date range for active view in Asia/Kolkata
  const dateRange = useMemo(() => {
    const base = new Date(`${currentDateStr}T12:00:00+05:30`);

    if (view === 'day') {
      const { startUtc, endUtc } = getKolkataDayBoundsUtc(currentDateStr);
      return { from: startUtc, to: endUtc, label: formatKolkataDate(base) };
    }

    if (view === 'week') {
      // Find Monday of the current week (0 = Sunday, 1 = Monday, ...)
      const day = base.getDay();
      const diffToMonday = (day === 0 ? -6 : 1) - day;
      const monday = new Date(base.getTime() + diffToMonday * 24 * 60 * 60 * 1000);
      const sunday = new Date(monday.getTime() + 6 * 24 * 60 * 60 * 1000);

      const monStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(monday);
      const sunStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(sunday);

      const { startUtc } = getKolkataDayBoundsUtc(monStr);
      const { endUtc } = getKolkataDayBoundsUtc(sunStr);

      const label = `${formatKolkataDate(monday, { day: 'numeric', month: 'short' })} – ${formatKolkataDate(sunday, { day: 'numeric', month: 'short', year: 'numeric' })}`;
      return { from: startUtc, to: endUtc, label, monday, days: 7 };
    }

    if (view === 'month') {
      const year = base.getFullYear();
      const month = base.getMonth();
      const firstDay = new Date(year, month, 1);
      const lastDay = new Date(year, month + 1, 0);

      const firstStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(firstDay);
      const lastStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(lastDay);

      const { startUtc } = getKolkataDayBoundsUtc(firstStr);
      const { endUtc } = getKolkataDayBoundsUtc(lastStr);
      const label = formatKolkataDate(base, { month: 'long', year: 'numeric' });

      return { from: startUtc, to: endUtc, label };
    }

    // Agenda: 14 days from current date
    const endAgenda = new Date(base.getTime() + 14 * 24 * 60 * 60 * 1000);
    const endStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(endAgenda);
    const { startUtc } = getKolkataDayBoundsUtc(currentDateStr);
    const { endUtc } = getKolkataDayBoundsUtc(endStr);
    const label = `Next 14 Days (${formatKolkataDate(base, { day: 'numeric', month: 'short' })} onwards)`;

    return { from: startUtc, to: endUtc, label };
  }, [currentDateStr, view]);

  // 2. Fetch appointments in active range
  const {
    data: appointments = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['doctor-calendar-appointments', doctorId, dateRange.from, dateRange.to],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<{ appointments: Appointment[] }>>(
        `/appointments?from=${dateRange.from}&to=${dateRange.to}&doctorId=${doctorId}&limit=100`
      );
      return res.data.data.appointments || [];
    },
    enabled: Boolean(doctorId),
  });

  // Navigation handlers
  const handleNavigate = (delta: number) => {
    const base = new Date(`${currentDateStr}T12:00:00+05:30`);
    let nextDate: Date;

    if (view === 'day') {
      nextDate = new Date(base.getTime() + delta * 24 * 60 * 60 * 1000);
    } else if (view === 'week') {
      nextDate = new Date(base.getTime() + delta * 7 * 24 * 60 * 60 * 1000);
    } else if (view === 'month') {
      nextDate = new Date(base.getFullYear(), base.getMonth() + delta, 1);
    } else {
      nextDate = new Date(base.getTime() + delta * 14 * 24 * 60 * 60 * 1000);
    }

    const nextStr = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(nextDate);

    setCurrentDateStr(nextStr);
  };

  const handleToday = () => {
    setCurrentDateStr(todayKolkata);
  };

  // State Machine Mutations
  const startConsultationMutation = useMutation({
    mutationFn: async (appointmentId: string) => {
      setActionError(null);
      const res = await api.post(`/appointments/${appointmentId}/start`);
      return res.data;
    },
    onSuccess: () => {
      setSelectedAppointment(null);
      queryClient.invalidateQueries({ queryKey: ['doctor-calendar-appointments'] });
      queryClient.invalidateQueries({ queryKey: ['queue-today'] });
    },
    onError: (err: unknown) => {
      const apiErr = getApiError(err);
      setActionError(apiErr.message);
    },
  });

  const completeConsultationMutation = useMutation({
    mutationFn: async (appointmentId: string) => {
      setActionError(null);
      const res = await api.post(`/appointments/${appointmentId}/complete`);
      return res.data;
    },
    onSuccess: () => {
      setSelectedAppointment(null);
      queryClient.invalidateQueries({ queryKey: ['doctor-calendar-appointments'] });
      queryClient.invalidateQueries({ queryKey: ['queue-today'] });
    },
    onError: (err: unknown) => {
      const apiErr = getApiError(err);
      setActionError(apiErr.message);
    },
  });

  const noShowMutation = useMutation({
    mutationFn: async (appointmentId: string) => {
      setActionError(null);
      const res = await api.post(`/appointments/${appointmentId}/no-show`);
      return res.data;
    },
    onSuccess: () => {
      setConfirmNoShowApt(null);
      setSelectedAppointment(null);
      queryClient.invalidateQueries({ queryKey: ['doctor-calendar-appointments'] });
      queryClient.invalidateQueries({ queryKey: ['queue-today'] });
    },
    onError: (err: unknown) => {
      const apiErr = getApiError(err);
      setActionError(apiErr.message);
    },
  });

  // Blocked dates map
  const isDateBlocked = (dateStr: string): boolean => {
    if (!doctorProfile?.blockedDates) return false;
    return doctorProfile.blockedDates.some((b) => {
      const bStr = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(new Date(b.date));
      return bStr === dateStr;
    });
  };

  // Week days calculation
  const weekDays = useMemo(() => {
    if (view !== 'week') return [];
    const base = new Date(`${currentDateStr}T12:00:00+05:30`);
    const day = base.getDay();
    const diffToMonday = (day === 0 ? -6 : 1) - day;
    const monday = new Date(base.getTime() + diffToMonday * 24 * 60 * 60 * 1000);

    return Array.from({ length: 7 }).map((_, i) => {
      const d = new Date(monday.getTime() + i * 24 * 60 * 60 * 1000);
      const dateStr = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(d);

      const dayOfWeek = d.getDay(); // 0 is Sun, 1 is Mon
      const isWorkingDay = Boolean(
        doctorProfile?.weeklyAvailability?.some(
          (w) => w.dayOfWeek === dayOfWeek && w.slots.length > 0
        )
      );

      const blocked = Boolean(
        doctorProfile?.blockedDates?.some((b) => b.date === dateStr)
      );
      const isToday = dateStr === todayKolkata;

      // Filter appointments on this day
      const dayAppointments = appointments.filter((a) => {
        const aptDateStr = new Intl.DateTimeFormat('en-CA', {
          timeZone: 'Asia/Kolkata',
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
        }).format(new Date(a.start));
        return aptDateStr === dateStr;
      });

      return {
        date: d,
        dateStr,
        dayOfWeek,
        isWorkingDay,
        isBlocked: blocked,
        isToday,
        appointments: dayAppointments,
      };
    });
  }, [currentDateStr, view, appointments, doctorProfile, todayKolkata]);

  // Compute patient details for Drawer
  const getPatientName = (apt?: Appointment | null): string => {
    if (!apt) return '';
    if (apt.patient && typeof apt.patient === 'object' && apt.patient.name) return apt.patient.name;
    if (apt.patientId && typeof apt.patientId === 'object' && 'name' in apt.patientId && apt.patientId.name)
      return apt.patientId.name;
    return 'Registered Patient';
  };

  const getPatientAge = (apt?: Appointment | null): string => {
    if (!apt) return '';
    const pObj = (apt.patient || (typeof apt.patientId === 'object' ? apt.patientId : null)) as { dob?: string } | null;
    const dob = pObj?.dob;
    if (!dob) return '';
    const birthYear = new Date(dob).getFullYear();
    const currentYear = new Date().getFullYear();
    const age = currentYear - birthYear;
    return age > 0 ? `${age} yrs` : '';
  };

  const canMarkNoShow = (apt?: Appointment | null): boolean => {
    if (!apt) return false;
    return new Date().getTime() >= new Date(apt.start).getTime();
  };

  return (
    <div className="flex flex-col gap-6 pb-12">
      {/* Page Header */}
      <PageHeader
        title="Calendar"
        subtitle="Consultation timetable, working hours, and appointment schedules."
        breadcrumbs={[
          { label: 'Doctor', href: '/doctor' },
          { label: 'Calendar' },
        ]}
      />

      {/* Global Action Error Alert Banner */}
      {actionError && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2">
            <Icon name="error" size="md" className="text-rose-600 shrink-0" />
            <span className="font-medium">{actionError}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="p-1 text-rose-600 hover:text-rose-800 rounded-md"
            aria-label="Dismiss error"
          >
            <Icon name="close" size="sm" />
          </button>
        </div>
      )}

      {/* Toolbar: Navigation & View Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-white border border-teal-100/70 shadow-xs">
        <div className="flex items-center gap-2 sm:gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleNavigate(-1)}
            aria-label="Previous period"
            title="Previous"
          >
            <Icon name="chevron_left" size="md" />
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={handleToday}
            aria-label="Go to today"
            className="font-medium text-xs"
          >
            Today
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => handleNavigate(1)}
            aria-label="Next period"
            title="Next"
          >
            <Icon name="chevron_right" size="md" />
          </Button>

          <span
            data-testid="calendar-period-label"
            className="text-sm font-bold font-headline text-on-surface ml-2"
          >
            {dateRange.label}
          </span>
        </div>

        {/* View Switcher Tabs */}
        <div className="flex items-center">
          <Tabs
            variant="pill"
            tabs={[
              { id: 'week', label: 'Week' },
              { id: 'day', label: 'Day' },
              { id: 'month', label: 'Month' },
              { id: 'agenda', label: 'Agenda' },
            ]}
            activeTab={view}
            onChange={(id) => setView(id as CalendarView)}
          />
        </div>
      </div>

      {/* Main Calendar View Port */}
      {isLoading ? (
        <Card className="p-6 space-y-4">
          <Skeleton className="h-10 w-full rounded-xl" />
          <Skeleton className="h-96 w-full rounded-2xl" />
        </Card>
      ) : isError ? (
        <Card className="p-6 text-center text-rose-700 bg-rose-50 border border-rose-200">
          <p className="text-sm font-semibold">Failed to load calendar appointments.</p>
          <Button variant="outline" size="sm" onClick={() => refetch()} className="mt-3">
            Retry
          </Button>
        </Card>
      ) : view === 'week' ? (
        /* ======================== WEEK VIEW ======================== */
        <div
          data-testid="calendar-week-view"
          className="grid grid-cols-1 md:grid-cols-7 gap-3 min-w-0"
        >
          {weekDays.map((col) => {
            const dayName = formatKolkataDate(col.date, { weekday: 'short' });
            const dayNum = formatKolkataDate(col.date, { day: 'numeric', month: 'short' });

            return (
              <div
                key={col.dateStr}
                data-testid={`week-col-${col.dateStr}`}
                className={`flex flex-col rounded-2xl border p-3 min-h-[460px] transition-all ${
                  col.isToday
                    ? 'bg-teal-50/50 border-teal-300 ring-1 ring-teal-200 shadow-xs'
                    : col.isBlocked
                    ? 'bg-slate-100/60 border-slate-200 opacity-75'
                    : !col.isWorkingDay
                    ? 'bg-slate-50/50 border-slate-200/80'
                    : 'bg-white border-teal-100/70'
                }`}
              >
                {/* Column Day Header */}
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100">
                  <div className="flex flex-col">
                    <span className="text-xs font-bold text-on-surface uppercase">
                      {dayName}
                    </span>
                    <span className="text-[11px] text-on-surface-variant font-medium">{dayNum}</span>
                  </div>
                  {col.isToday && (
                    <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-secondary text-white">
                      Today
                    </span>
                  )}
                  {col.isBlocked && (
                    <span className="px-1.5 py-0.5 rounded-full text-[9px] font-semibold bg-rose-100 text-rose-700">
                      Blocked
                    </span>
                  )}
                </div>

                {/* Day Content Area */}
                <div className="flex-1 flex flex-col gap-2 overflow-y-auto max-h-[500px]">
                  {col.isBlocked ? (
                    <div className="flex-1 flex items-center justify-center p-3 text-center text-xs text-on-surface-variant italic">
                      Clinician on scheduled leave
                    </div>
                  ) : col.appointments.length === 0 ? (
                    <div className="flex-1 flex items-center justify-center p-3 text-center text-[11px] text-on-surface-variant italic">
                      {col.isWorkingDay ? 'No bookings' : 'Off-duty'}
                    </div>
                  ) : (
                    col.appointments.map((apt) => (
                      <button
                        key={apt._id}
                        type="button"
                        data-testid={`calendar-event-${apt._id}`}
                        onClick={() => setSelectedAppointment(apt)}
                        className="w-full text-left p-2.5 rounded-xl border border-teal-100 hover:border-teal-300 bg-white shadow-xs hover:shadow-sm transition-all focus-visible:ring-2 focus-visible:ring-secondary outline-none cursor-pointer group"
                      >
                        <div className="flex items-center justify-between text-[11px] text-on-surface-variant mb-1">
                          <span className="font-mono font-bold text-teal-800">
                            #{apt.tokenNumber}
                          </span>
                          <span className="font-mono">{formatKolkataTime(apt.start)}</span>
                        </div>
                        <p className="text-xs font-bold text-on-surface truncate group-hover:text-primary">
                          {getPatientName(apt)}
                        </p>
                        <div className="mt-1.5">
                          <StatusChip
                            label={formatAppointmentStatus(apt.status)}
                            variant={getAppointmentStatusVariant(apt.status)}
                          />
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : view === 'day' ? (
        /* ======================== DAY VIEW ======================== */
        <Card data-testid="calendar-day-view" className="p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold font-headline text-on-surface">
                {formatKolkataDate(new Date(`${currentDateStr}T12:00:00+05:30`))}
              </h3>
              {currentDateStr === todayKolkata && (
                <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-secondary text-white">
                  Today
                </span>
              )}
              {isDateBlocked(currentDateStr) && (
                <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-rose-100 text-rose-700">
                  Leave / Blocked
                </span>
              )}
            </div>
            <span className="text-xs text-on-surface-variant">
              {appointments.length} consultation{appointments.length === 1 ? '' : 's'} scheduled
            </span>
          </div>

          {appointments.length === 0 ? (
            <EmptyState
              title="No consultations scheduled for this date"
              description="Your consultation schedule is completely free for this calendar day."
              icon="event_available"
            />
          ) : (
            <div className="flex flex-col gap-2.5">
              {appointments.map((apt) => (
                <div
                  key={apt._id}
                  onClick={() => setSelectedAppointment(apt)}
                  className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-4 rounded-2xl bg-surface-container-low border border-teal-100 hover:border-teal-300 transition-colors cursor-pointer gap-3"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-12 h-12 rounded-xl bg-teal-100 text-teal-900 flex items-center justify-center font-mono font-bold text-sm shrink-0">
                      #{apt.tokenNumber}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-on-surface truncate">
                          {getPatientName(apt)}
                        </span>
                        <StatusChip
                          label={formatAppointmentStatus(apt.status)}
                          variant={getAppointmentStatusVariant(apt.status)}
                        />
                      </div>
                      <p className="text-xs text-on-surface-variant truncate mt-0.5">
                        {apt.reason || 'General specialist consultation'} •{' '}
                        {formatKolkataTime(apt.start)} – {formatKolkataTime(apt.end)}
                      </p>
                    </div>
                  </div>

                  <Button variant="outline" size="sm" className="shrink-0 text-xs">
                    View Details
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Card>
      ) : view === 'month' ? (
        /* ======================== MONTH VIEW ======================== */
        <Card data-testid="calendar-month-view" className="p-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
            <h3 className="text-base font-bold font-headline text-on-surface">
              {dateRange.label}
            </h3>
            <span className="text-xs text-on-surface-variant">
              Total {appointments.length} consultations
            </span>
          </div>

          <div className="grid grid-cols-7 gap-2">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
              <div
                key={d}
                className="text-center font-bold text-xs uppercase text-on-surface-variant py-2"
              >
                {d}
              </div>
            ))}

            {Array.from({ length: 31 }).map((_, i) => {
              const dayNum = i + 1;
              const dateObj = new Date(new Date(`${currentDateStr}T12:00:00+05:30`).getFullYear(), new Date(`${currentDateStr}T12:00:00+05:30`).getMonth(), dayNum);
              if (dateObj.getMonth() !== new Date(`${currentDateStr}T12:00:00+05:30`).getMonth()) return null;

              const dateStr = new Intl.DateTimeFormat('en-CA', {
                timeZone: 'Asia/Kolkata',
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
              }).format(dateObj);

              const isToday = dateStr === todayKolkata;
              const count = appointments.filter((a) => {
                const aStr = new Intl.DateTimeFormat('en-CA', {
                  timeZone: 'Asia/Kolkata',
                  year: 'numeric',
                  month: '2-digit',
                  day: '2-digit',
                }).format(new Date(a.start));
                return aStr === dateStr;
              }).length;

              return (
                <button
                  key={dateStr}
                  type="button"
                  onClick={() => {
                    setCurrentDateStr(dateStr);
                    setView('day');
                  }}
                  className={`p-3 rounded-xl border text-left flex flex-col justify-between min-h-[72px] transition-colors hover:border-teal-300 ${
                    isToday
                      ? 'bg-teal-50 border-teal-300'
                      : count > 0
                      ? 'bg-white border-teal-100'
                      : 'bg-slate-50/40 border-slate-200/60'
                  }`}
                >
                  <span className={`text-xs font-bold ${isToday ? 'text-teal-800' : 'text-on-surface'}`}>
                    {dayNum}
                  </span>
                  {count > 0 && (
                    <span className="self-end px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-teal-100 text-teal-800">
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </Card>
      ) : (
        /* ======================== AGENDA VIEW ======================== */
        <Card data-testid="calendar-agenda-view" className="p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-base font-bold font-headline text-on-surface">
              Chronological Consultation Agenda
            </h3>
            <span className="text-xs text-on-surface-variant">
              {appointments.length} upcoming appointments
            </span>
          </div>

          {appointments.length === 0 ? (
            <EmptyState
              title="No upcoming consultations"
              description="There are no patient visits in the agenda for the selected timeframe."
              icon="calendar_month"
            />
          ) : (
            <div className="flex flex-col gap-2.5">
              {appointments.map((apt) => (
                <div
                  key={apt._id}
                  onClick={() => setSelectedAppointment(apt)}
                  className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-3.5 rounded-xl bg-white border border-teal-100 hover:border-teal-300 transition-colors cursor-pointer gap-3 shadow-xs"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-lg bg-teal-50 text-teal-900 flex items-center justify-center font-mono font-bold text-xs shrink-0 border border-teal-200">
                      #{apt.tokenNumber}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-on-surface truncate">
                          {getPatientName(apt)}
                        </span>
                        <StatusChip
                          label={formatAppointmentStatus(apt.status)}
                          variant={getAppointmentStatusVariant(apt.status)}
                        />
                      </div>
                      <p className="text-[11px] text-on-surface-variant truncate mt-0.5">
                        {formatKolkataDate(apt.start)} • {formatKolkataTime(apt.start)} –{' '}
                        {formatKolkataTime(apt.end)} • {apt.reason || 'General appointment'}
                      </p>
                    </div>
                  </div>

                  <Button variant="ghost" size="sm" className="text-xs text-teal-700">
                    Details
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Appointment Detail Drawer */}
      <Drawer
        isOpen={Boolean(selectedAppointment)}
        onClose={() => setSelectedAppointment(null)}
        title={selectedAppointment ? `Token #${selectedAppointment.tokenNumber}` : 'Appointment'}
        description={selectedAppointment ? selectedAppointment.appointmentCode : ''}
        footer={
          selectedAppointment && (
            <div className="flex items-center gap-2 w-full justify-end">
              {selectedAppointment.status === 'checked_in' && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => startConsultationMutation.mutate(selectedAppointment._id)}
                  isLoading={startConsultationMutation.isPending}
                >
                  <Icon name="play_arrow" size="sm" />
                  <span>Call In</span>
                </Button>
              )}

              {selectedAppointment.status === 'in_consultation' && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => completeConsultationMutation.mutate(selectedAppointment._id)}
                  isLoading={completeConsultationMutation.isPending}
                >
                  <Icon name="check_circle" size="sm" />
                  <span>Complete</span>
                </Button>
              )}

              {['booked', 'checked_in'].includes(selectedAppointment.status) && (
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={!canMarkNoShow(selectedAppointment) || noShowMutation.isPending}
                  title={
                    canMarkNoShow(selectedAppointment)
                      ? 'Mark as no-show'
                      : 'No-show can only be marked after the slot start time.'
                  }
                  onClick={() => setConfirmNoShowApt(selectedAppointment)}
                  className="text-rose-700 hover:bg-rose-50 text-xs"
                >
                  <span>Mark No-Show</span>
                </Button>
              )}
            </div>
          )
        }
      >
        {selectedAppointment && (
          <div className="flex flex-col gap-5 text-sm">
            {/* Status & Code */}
            <div className="flex items-center justify-between p-3.5 rounded-xl bg-teal-50/50 border border-teal-100">
              <div className="flex flex-col">
                <span className="text-[10px] uppercase font-bold text-on-surface-variant">Current Status</span>
                <span className="mt-1">
                  <StatusChip
                    label={formatAppointmentStatus(selectedAppointment.status)}
                    variant={getAppointmentStatusVariant(selectedAppointment.status)}
                  />
                </span>
              </div>
              <div className="flex flex-col text-right">
                <span className="text-[10px] uppercase font-bold text-on-surface-variant">Appointment Code</span>
                <span className="font-mono font-bold text-xs text-primary mt-1">
                  {selectedAppointment.appointmentCode}
                </span>
              </div>
            </div>

            {/* Patient Details */}
            <div className="flex flex-col gap-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                Patient Information
              </h4>
              <div className="p-3.5 rounded-xl bg-white border border-slate-200/80 flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-on-surface text-base">
                    {getPatientName(selectedAppointment)}
                  </span>
                  {getPatientAge(selectedAppointment) && (
                    <span className="text-xs text-on-surface-variant font-medium">
                      {getPatientAge(selectedAppointment)}
                    </span>
                  )}
                </div>
                <p className="text-xs text-on-surface-variant">
                  Reason for visit: {selectedAppointment.reason || 'General specialist consultation'}
                </p>
                <div className="pt-2 mt-2 border-t border-slate-100 flex items-center justify-between">
                  <Link
                    to="/doctor/patients"
                    className="text-xs font-semibold text-teal-700 hover:text-primary flex items-center gap-1"
                  >
                    <span>View assigned patients directory</span>
                    <Icon name="arrow_forward" size="xs" />
                  </Link>
                </div>
              </div>
            </div>

            {/* Schedule Details */}
            <div className="flex flex-col gap-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                Timetable & Slot
              </h4>
              <div className="p-3.5 rounded-xl bg-white border border-slate-200/80 flex flex-col gap-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-on-surface-variant">Date</span>
                  <span className="font-medium text-on-surface">
                    {formatKolkataDate(selectedAppointment.start)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-on-surface-variant">Scheduled Slot</span>
                  <span className="font-mono font-medium text-on-surface">
                    {formatKolkataTime(selectedAppointment.start)} – {formatKolkataTime(selectedAppointment.end)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-on-surface-variant">Consultation Fee</span>
                  <span className="font-mono font-bold text-primary">
                    ₹{selectedAppointment.fee ?? doctorProfile?.consultationFee ?? 800}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </Drawer>

      {/* Confirm No-Show Dialog */}
      <ConfirmModal
        isOpen={Boolean(confirmNoShowApt)}
        onClose={() => setConfirmNoShowApt(null)}
        onConfirm={() => {
          if (confirmNoShowApt) {
            noShowMutation.mutate(confirmNoShowApt._id);
          }
        }}
        title="Mark Patient as No-Show?"
        description={
          confirmNoShowApt
            ? `Are you sure you want to mark Token #${confirmNoShowApt.tokenNumber} (${getPatientName(
                confirmNoShowApt
              )}) as absent?`
            : ''
        }
        confirmLabel="Mark No-Show"
        confirmVariant="danger"
        isLoading={noShowMutation.isPending}
      />
    </div>
  );
}
