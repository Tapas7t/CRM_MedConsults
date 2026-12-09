import React, { useState, useRef, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, getApiError } from '../../lib/api';
import { useDocumentMeta } from '../../lib/seo';
import {
  getTodayKolkataString,
  getTomorrowKolkataString,
  getKolkataOffsetDateString,
  getKolkataWeekDays,
  getKolkataWeekBoundsUtc,
  formatKolkataDate,
  formatKolkataTime,
  formatKolkataDayHeader,
} from '../../lib/date';
import { PageHeader } from '../../components/ui/PageHeader';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Card } from '../../components/ui/Card';
import { Modal } from '../../components/ui/Modal';
import { FormField } from '../../components/ui/FormField';
import { Skeleton } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import { StatusChip, getAppointmentStatusVariant } from '../../components/ui/StatusChip';
import { RowActions } from '../../components/ui/RowActions';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import { Icon } from '../../components/ui/Icon';
import { formatAppointmentStatus, formatAppointmentType } from '../../lib/labels';
import { QueuePass } from '../../components/QueuePass';
import { WalkInModal } from './WalkInModal';
import type {
  Appointment,
  DoctorPublic,
  DoctorSlotsResponse,
  Slot,
  ApiSuccessResponse,
} from '../../types';

export function StaffAppointmentsPage() {
  useDocumentMeta(
    'Clinic Appointments Schedule',
    'Manage in-clinic consultation rosters, scanner check-ins, and walk-in OPD queue tokens.'
  );

  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const todayKolkata = getTodayKolkataString();
  const tomorrowKolkata = getTomorrowKolkataString();
  const [mountTimeMs] = useState(() => Date.now());

  // Active view: 'today' | 'tomorrow' | 'week'
  const urlView = searchParams.get('view');
  const activeView: 'today' | 'tomorrow' | 'week' =
    urlView === 'tomorrow' ? 'tomorrow' : urlView === 'week' ? 'week' : 'today';

  // Selected date from URL or default based on view
  const urlDate = searchParams.get('date');
  const urlFrom = searchParams.get('from');
  const urlTo = searchParams.get('to');
  const isInitialRange = urlView === 'range' || (Boolean(urlFrom) && Boolean(urlTo));

  const [dateMode, setDateMode] = useState<'single' | 'range'>(isInitialRange ? 'range' : 'single');
  const [rangeFrom, setRangeFrom] = useState<string>(
    urlFrom && /^\d{4}-\d{2}-\d{2}$/.test(urlFrom) ? urlFrom : todayKolkata
  );
  const [rangeTo, setRangeTo] = useState<string>(
    urlTo && /^\d{4}-\d{2}-\d{2}$/.test(urlTo) ? urlTo : getKolkataOffsetDateString(6, todayKolkata)
  );

  const selectedDate =
    urlDate && /^\d{4}-\d{2}-\d{2}$/.test(urlDate)
      ? urlDate
      : activeView === 'tomorrow'
      ? tomorrowKolkata
      : todayKolkata;

  const singleDateInputRef = useRef<HTMLInputElement>(null);
  const fromDateInputRef = useRef<HTMLInputElement>(null);
  const toDateInputRef = useRef<HTMLInputElement>(null);

  const triggerPicker = (ref: React.RefObject<HTMLInputElement | null>) => {
    try {
      ref.current?.showPicker();
    } catch {
      ref.current?.focus();
    }
  };

  // Filter states
  // Optional ?doctorId= deep link (used by the admin Doctors drawer schedule links)
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>(() => searchParams.get('doctorId') || '');
  const [selectedStatus, setSelectedStatus] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const [allAppointments, setAllAppointments] = useState<Appointment[]>([]);

  // Modals state
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [selectedPassAppointment, setSelectedPassAppointment] = useState<Appointment | null>(null);

  // Check In By Code state
  const [codeScanInput, setCodeScanInput] = useState('');
  const [codeScanResult, setCodeScanResult] = useState<Appointment | null>(null);
  const [codeScanLoading, setCodeScanLoading] = useState(false);
  const [codeScanError, setCodeScanError] = useState<string | null>(null);
  const [codeScanSuccess, setCodeScanSuccess] = useState<string | null>(null);
  const scanInputRef = useRef<HTMLInputElement>(null);

  // Cancellation Modal state
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [appointmentToCancel, setAppointmentToCancel] = useState<Appointment | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelError, setCancelError] = useState<string | null>(null);

  // Reschedule Modal state
  const [rescheduleModalOpen, setRescheduleModalOpen] = useState(false);
  const [appointmentToReschedule, setAppointmentToReschedule] = useState<Appointment | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState<string>(todayKolkata);
  const [rescheduleSlot, setRescheduleSlot] = useState<Slot | null>(null);
  const [rescheduleError, setRescheduleError] = useState<string | null>(null);

  // General action error
  const [actionError, setActionError] = useState<string | null>(null);

  // View & Date Navigation Handlers updating URL
  const handleSelectView = (view: 'today' | 'tomorrow' | 'week') => {
    setPage(1);
    setDateMode('single');
    if (view === 'today') {
      setSearchParams({ view: 'today', date: todayKolkata });
    } else if (view === 'tomorrow') {
      setSearchParams({ view: 'tomorrow', date: tomorrowKolkata });
    } else {
      setSearchParams({ view: 'week', date: todayKolkata });
    }
  };

  const handleDateChange = (newDate: string) => {
    setPage(1);
    setDateMode('single');
    const view = newDate === todayKolkata ? 'today' : newDate === tomorrowKolkata ? 'tomorrow' : 'today';
    setSearchParams({ view, date: newDate });
  };

  const handleRangeChange = (newFrom: string, newTo: string) => {
    setPage(1);
    setDateMode('range');
    setRangeFrom(newFrom);
    setRangeTo(newTo);
    setSearchParams({ view: 'range', from: newFrom, to: newTo });
  };

  // Reset page when filters change
  const filterKey = `${activeView}|${dateMode}|${selectedDate}|${rangeFrom}|${rangeTo}|${selectedDoctorId}|${selectedStatus}`;
  const [prevFilterKey, setPrevFilterKey] = useState(filterKey);
  if (filterKey !== prevFilterKey) {
    setPrevFilterKey(filterKey);
    setPage(1);
  }

  // 1. Fetch Doctors for filters
  const { data: doctors = [] } = useQuery({
    queryKey: ['doctors', 'approved'],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<{ doctors: DoctorPublic[] }>>('/doctors');
      return res.data.data.doctors || [];
    },
  });

  // Week calculation starting today (or from selectedDate if custom date in week view)
  const weekBaseDate = activeView === 'week' ? todayKolkata : selectedDate;
  const weekDays = useMemo(() => getKolkataWeekDays(weekBaseDate), [weekBaseDate]);
  const weekBounds = useMemo(() => getKolkataWeekBoundsUtc(weekBaseDate), [weekBaseDate]);

  const isDateRange = dateMode === 'range';

  // 2. Fetch Appointments for the selected view
  const {
    data: appointmentsData,
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useQuery({
    queryKey: [
      'appointments',
      isDateRange ? 'range' : activeView,
      isDateRange ? `${rangeFrom}_${rangeTo}` : activeView === 'week' ? weekBounds.fromUtc : selectedDate,
      selectedDoctorId,
      selectedStatus,
      page,
    ],
    queryFn: async () => {
      const params: Record<string, string | number> = { limit: 100, page };
      if (isDateRange) {
        params.from = `${rangeFrom}T00:00:00+05:30`;
        params.to = `${rangeTo}T23:59:59+05:30`;
      } else if (activeView === 'week') {
        params.from = weekBounds.fromUtc;
        params.to = weekBounds.toUtc;
      } else {
        params.date = selectedDate;
      }
      if (selectedDoctorId) params.doctorId = selectedDoctorId;
      if (selectedStatus) params.status = selectedStatus;
      const res = await api.get<
        ApiSuccessResponse<{
          appointments: Appointment[];
          pagination?: { total?: number; totalPages?: number };
        }>
      >('/appointments', { params });
      return res.data.data;
    },
  });

  // Accumulate pages for week view if user clicks "Load more"
  const [prevApptsData, setPrevApptsData] = useState(appointmentsData);
  const [prevApptsPage, setPrevApptsPage] = useState(page);
  if (appointmentsData !== prevApptsData || page !== prevApptsPage) {
    setPrevApptsData(appointmentsData);
    setPrevApptsPage(page);
    if (appointmentsData?.appointments) {
      if (page === 1) {
        setAllAppointments(appointmentsData.appointments);
      } else {
        setAllAppointments((prev) => {
          const existingIds = new Set(prev.map((a) => a._id));
          const newOnes = appointmentsData.appointments.filter((a) => !existingIds.has(a._id));
          return [...prev, ...newOnes];
        });
      }
    }
  }

  const appointmentsList = appointmentsData?.appointments
    ? page === 1
      ? appointmentsData.appointments
      : allAppointments
    : allAppointments;

  // 3. Fetch Slots for Reschedule Modal
  const rescheduleDoctorId =
    typeof appointmentToReschedule?.doctorId === 'object'
      ? (appointmentToReschedule.doctorId as { _id?: string })?._id
      : appointmentToReschedule?.doctorId;

  const { data: rescheduleSlotsData, isLoading: isRescheduleSlotsLoading } = useQuery({
    queryKey: ['doctor-slots', rescheduleDoctorId, rescheduleDate],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<DoctorSlotsResponse>>(
        `/doctors/${rescheduleDoctorId}/slots?date=${rescheduleDate}`
      );
      return res.data.data;
    },
    enabled: rescheduleModalOpen && Boolean(rescheduleDoctorId) && Boolean(rescheduleDate),
  });

  // 4. Check In By Code - Scanner Lookup & Confirmation
  const handleLookupCode = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const raw = codeScanInput.trim();
    if (!raw) return;

    setCodeScanLoading(true);
    setCodeScanError(null);
    setCodeScanSuccess(null);
    setCodeScanResult(null);

    try {
      const res = await api.get<ApiSuccessResponse<Appointment | { appointment: Appointment }>>(`/appointments/by-code/${raw}`);
      const payload = res.data.data;
      setCodeScanResult('appointment' in payload ? payload.appointment : payload);
    } catch (err: unknown) {
      const apiErr = getApiError(err);
      setCodeScanError(apiErr.message);
    } finally {
      setCodeScanLoading(false);
    }
  };

  const handleConfirmCheckInByCode = async () => {
    if (!codeScanResult) return;
    setCodeScanLoading(true);
    setCodeScanError(null);

    try {
      await api.post('/appointments/check-in-by-code', {
        code: codeScanResult.appointmentCode,
      });
      setCodeScanSuccess(`Patient checked in! Assigned OPD Token #${codeScanResult.tokenNumber}.`);
      setCodeScanResult(null);
      setCodeScanInput('');
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      queryClient.invalidateQueries({ queryKey: ['appointments-today'] });
      queryClient.invalidateQueries({ queryKey: ['appointments-summary'] });
      queryClient.invalidateQueries({ queryKey: ['queue-today'] });
    } catch (err: unknown) {
      const apiErr = getApiError(err);
      setCodeScanError(apiErr.message);
    } finally {
      setCodeScanLoading(false);
    }
  };

  // 5. Row action mutations
  const checkInMutation = useMutation({
    mutationFn: async (appointmentId: string) => {
      setActionError(null);
      await api.post(`/appointments/${appointmentId}/check-in`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      queryClient.invalidateQueries({ queryKey: ['appointments-today'] });
      queryClient.invalidateQueries({ queryKey: ['appointments-summary'] });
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
      await api.post(`/appointments/${appointmentId}/no-show`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      queryClient.invalidateQueries({ queryKey: ['appointments-today'] });
      queryClient.invalidateQueries({ queryKey: ['appointments-summary'] });
      queryClient.invalidateQueries({ queryKey: ['queue-today'] });
    },
    onError: (err: unknown) => {
      const apiErr = getApiError(err);
      setActionError(apiErr.message);
    },
  });

  const cancelMutation = useMutation({
    mutationFn: async () => {
      setCancelError(null);
      if (!appointmentToCancel) return;
      await api.post(`/appointments/${appointmentToCancel._id}/cancel`, {
        reason: cancelReason.trim() || undefined,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      queryClient.invalidateQueries({ queryKey: ['appointments-today'] });
      queryClient.invalidateQueries({ queryKey: ['appointments-summary'] });
      queryClient.invalidateQueries({ queryKey: ['queue-today'] });
      queryClient.invalidateQueries({ queryKey: ['doctor-slots'] });
      setCancelModalOpen(false);
      setAppointmentToCancel(null);
      setCancelReason('');
    },
    onError: (err: unknown) => {
      const apiErr = getApiError(err);
      setCancelError(apiErr.message);
    },
  });

  const rescheduleMutation = useMutation({
    mutationFn: async () => {
      setRescheduleError(null);
      if (!appointmentToReschedule || !rescheduleSlot) {
        throw new Error('Please select a new consultation slot.');
      }
      await api.post(`/appointments/${appointmentToReschedule._id}/reschedule`, {
        start: rescheduleSlot.start,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      queryClient.invalidateQueries({ queryKey: ['appointments-today'] });
      queryClient.invalidateQueries({ queryKey: ['appointments-summary'] });
      queryClient.invalidateQueries({ queryKey: ['queue-today'] });
      setRescheduleModalOpen(false);
      setAppointmentToReschedule(null);
      setRescheduleSlot(null);
    },
    onError: (err: unknown) => {
      const apiErr = getApiError(err);
      setRescheduleError(apiErr.message);
    },
  });

  // Filter appointments locally by search query if provided
  const isInactive = (status: string) => status === 'cancelled' || status === 'no_show';

  const filteredAppointments = appointmentsList
    .filter((appt) => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase().trim();
      const patientObj = typeof appt.patientId === 'object' ? appt.patientId : null;
      const doctorObj = typeof appt.doctorId === 'object' ? appt.doctorId : null;
      const pName = (appt.patient?.name || patientObj?.name || '').toLowerCase();
      const pPhone = (appt.patient?.phone || patientObj?.phone || '').toLowerCase();
      const docName = (appt.doctor?.name || doctorObj?.name || (doctorObj as { userId?: { name?: string } } | null)?.userId?.name || '').toLowerCase();
      const code = (appt.appointmentCode || '').toLowerCase();
      const token = String(appt.tokenNumber);
      return pName.includes(q) || pPhone.includes(q) || docName.includes(q) || code.includes(q) || token === q;
    })
    .sort((a, b) => {
      const aInactive = isInactive(a.status);
      const bInactive = isInactive(b.status);
      if (aInactive !== bInactive) {
        return aInactive ? 1 : -1;
      }
      return new Date(a.start).getTime() - new Date(b.start).getTime();
    });

  // Dynamic Empty State message
  const getEmptyTitle = () => {
    if (activeView === 'tomorrow') return 'No appointments tomorrow';
    if (activeView === 'week') return 'No appointments this week';
    if (selectedDate === todayKolkata) return 'No appointments today';
    return `No appointments on ${formatKolkataDate(selectedDate)}`;
  };

  // Helper renderer for a single appointment table row
  const renderAppointmentRow = (appt: Appointment) => {
    const patientObj = typeof appt.patientId === 'object' ? appt.patientId : null;
    const doctorObj = typeof appt.doctorId === 'object' ? appt.doctorId : null;

    // Strict naming fallback: never use "Patient" or "Doctor"; show "—" if missing
    const patientName = appt.patient?.name || patientObj?.name || '—';
    const patientPhone = appt.patient?.phone || patientObj?.phone || '';
    const patientCode = (appt.patient as { patientCode?: string } | undefined)?.patientCode || (patientObj as { patientCode?: string } | null)?.patientCode || appt.appointmentCode;
    const doctorName =
      appt.doctor?.name ||
      doctorObj?.name ||
      (doctorObj as { userId?: { name?: string } } | null)?.userId?.name ||
      '—';
    const specialty = appt.doctor?.specialty || doctorObj?.specialty || '';
    const room = appt.doctor?.clinicRoom || doctorObj?.clinicRoom || '—';

    const isSlotPast = new Date(appt.start).getTime() < mountTimeMs;
    const isBookedPast = appt.status === 'booked' && isSlotPast;
    const inactive = isInactive(appt.status);

    return (
      <tr
        key={appt._id}
        className={`h-14 transition-colors ${
          inactive
            ? 'opacity-60 bg-slate-50/50 hover:bg-slate-100/50'
            : 'hover:bg-teal-50/30'
        }`}
      >
        <td className="py-2 px-4 font-mono font-medium text-on-surface">
          <div className="flex flex-col">
            <span>{formatKolkataTime(appt.start)}</span>
            {isBookedPast && (
              <span className="text-[10px] text-amber-700 font-semibold leading-tight">
                Not arrived
              </span>
            )}
          </div>
        </td>
        <td className="py-2 px-4 font-bold text-primary">
          #{String(appt.tokenNumber).padStart(2, '0')}
        </td>
        <td className="py-2 px-4">
          <div className="flex flex-col min-w-0">
            <div className="font-bold text-on-surface truncate">{patientName}</div>
            <div className="text-[11px] text-on-surface-variant font-mono flex items-center gap-1.5 truncate">
              <span>{appt.appointmentCode}</span>
              {patientCode && patientCode !== appt.appointmentCode && <span>({patientCode})</span>}
              {patientPhone && <span>• {patientPhone}</span>}
            </div>
          </div>
        </td>
        <td className="py-2 px-4 text-on-surface-variant">
          <div className="font-medium text-on-surface truncate">{doctorName}</div>
          <div className="text-[11px] truncate">
            <span>{room}</span>
            {specialty && <span> • {specialty}</span>}
          </div>
        </td>
        <td className="py-2 px-4">
          <StatusChip
            label={formatAppointmentType(appt.isWalkIn)}
            variant="neutral"
            size="sm"
          />
        </td>
        <td className="py-2 px-4">
          <StatusChip
            label={formatAppointmentStatus(appt.status)}
            variant={getAppointmentStatusVariant(appt.status)}
            size="sm"
            pulse={appt.status === 'checked_in' || appt.status === 'in_consultation'}
          />
        </td>
        <td className="py-2 px-4 text-right">
          <RowActions
            primaryAction={
              appt.status === 'booked'
                ? {
                    label: 'Check In',
                    onClick: () => checkInMutation.mutate(appt._id),
                    disabled: checkInMutation.isPending && checkInMutation.variables === appt._id,
                    variant: 'outline',
                  }
                : ['checked_in', 'completed', 'cancelled', 'no_show'].includes(appt.status)
                ? {
                    label: 'Pass',
                    onClick: () => setSelectedPassAppointment(appt),
                    variant: 'ghost',
                  }
                : undefined
            }
            secondaryActions={[
              ...(appt.status === 'booked'
                ? [
                    {
                      label: 'Reschedule',
                      onClick: () => {
                        setAppointmentToReschedule(appt);
                        setRescheduleDate(todayKolkata);
                        setRescheduleSlot(null);
                        setRescheduleError(null);
                        setRescheduleModalOpen(true);
                      },
                    },
                    {
                      label: 'Cancel',
                      destructive: true,
                      onClick: () => {
                        setAppointmentToCancel(appt);
                        setCancelReason('');
                        setCancelError(null);
                        setCancelModalOpen(true);
                      },
                    },
                    ...(isSlotPast
                      ? [
                          {
                            label: 'Mark no-show',
                            onClick: () => noShowMutation.mutate(appt._id),
                            disabled: noShowMutation.isPending && noShowMutation.variables === appt._id,
                          },
                        ]
                      : []),
                    {
                      label: 'Pass',
                      onClick: () => setSelectedPassAppointment(appt),
                    },
                  ]
                : []),
              ...(appt.status === 'checked_in'
                ? [
                    {
                      label: 'No-Show',
                      onClick: () => noShowMutation.mutate(appt._id),
                      disabled: noShowMutation.isPending && noShowMutation.variables === appt._id,
                    },
                    {
                      label: 'Cancel',
                      destructive: true,
                      onClick: () => {
                        setAppointmentToCancel(appt);
                        setCancelReason('');
                        setCancelError(null);
                        setCancelModalOpen(true);
                      },
                    },
                  ]
                : []),
            ]}
            moreAriaLabel={`Options for appointment #${appt.tokenNumber} - ${patientName}`}
          />
        </td>
      </tr>
    );
  };

  return (
    <div className="flex flex-col gap-6 pb-12">
      <PageHeader
        title="Appointments"
        subtitle="Daily consultation calendar, fast-track barcode check-in, and doctor queue management."
        actions={
          <div className="flex items-center gap-3">
            <Button
              variant="primary"
              onClick={() => setWalkInOpen(true)}
              leftIcon={<Icon name="add_box" size="sm" />}
            >
              Register Walk-in
            </Button>
          </div>
        }
      />

      {actionError && (
        <div className="p-4 rounded-xl bg-error-container/20 border border-error/30 text-error text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-base">error</span>
            <span>{actionError}</span>
          </div>
          <button onClick={() => setActionError(null)} className="font-bold hover:underline cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {/* Check In By Code Station */}
      <Card padding="md" className="bg-white/90 backdrop-blur-sm border border-teal-100/80 rounded-2xl shadow-sm">
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="font-headline text-xs font-bold text-primary uppercase tracking-wider flex items-center gap-1.5">
              <span className="material-symbols-outlined text-base text-secondary">qr_code_scanner</span>
              <span>Fast-Track Check-In Station</span>
            </span>
            <span className="text-[11px] text-on-surface-variant">
              Autofocus &amp; Scanner Ready
            </span>
          </div>

          <form onSubmit={handleLookupCode} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="flex-1">
              <Input
                ref={scanInputRef}
                placeholder="Scan or enter 8-character appointment code (e.g. APT-8X92KM)..."
                value={codeScanInput}
                onChange={(e) => setCodeScanInput(e.target.value.toUpperCase())}
                autoFocus
                leftIcon={<span className="material-symbols-outlined text-base text-secondary">barcode</span>}
              />
            </div>
            <Button
              type="submit"
              variant="secondary"
              isLoading={codeScanLoading}
              leftIcon={<span className="material-symbols-outlined text-base text-secondary">search</span>}
            >
              Verify Code
            </Button>
          </form>

          {codeScanError && (
            <p className="text-xs text-error font-semibold flex items-center gap-1.5 mt-1">
              <span className="material-symbols-outlined text-sm">warning</span>
              <span>{codeScanError}</span>
            </p>
          )}

          {codeScanSuccess && (
            <p className="text-xs text-emerald-700 font-semibold flex items-center gap-1.5 mt-1">
              <span className="material-symbols-outlined text-sm">check_circle</span>
              <span>{codeScanSuccess}</span>
            </p>
          )}

          {codeScanResult && (
            <div className="p-3.5 rounded-xl bg-teal-50 border border-teal-200/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mt-1 animate-in fade-in">
              <div>
                <span className="text-[10px] font-bold text-secondary uppercase tracking-wider">
                  Appointment Verified:
                </span>
                <p className="font-bold text-sm text-on-surface mt-0.5">
                  {codeScanResult.patient?.name || '—'} ({codeScanResult.patient?.phone || '—'})
                </p>
                <div className="flex flex-wrap items-center gap-2 text-xs text-primary mt-1">
                  <span>
                    {codeScanResult.doctor?.name || '—'} • Token #{String(codeScanResult.tokenNumber).padStart(2, '0')}
                  </span>
                  <StatusChip
                    label={formatAppointmentStatus(codeScanResult.status)}
                    variant={getAppointmentStatusVariant(codeScanResult.status)}
                    size="sm"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Button variant="ghost" size="sm" onClick={() => setCodeScanResult(null)}>
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={handleConfirmCheckInByCode}
                  isLoading={codeScanLoading}
                  leftIcon={<span className="material-symbols-outlined text-sm">how_to_reg</span>}
                >
                  Confirm Check In
                </Button>
              </div>
            </div>
          )}
        </div>
      </Card>

      {/* Date Navigation & Filters Toolbar */}
      <div className="p-4 rounded-2xl bg-white/90 backdrop-blur-sm border border-teal-100/80 shadow-xs flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
        {/* Segmented Control "Today | Tomorrow | This week" and Custom Date Picker */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Segmented Control */}
          <div
            data-testid="view-segmented-control"
            className="inline-flex items-center p-1 bg-teal-50/70 border border-teal-100/80 rounded-full gap-1 shadow-inner"
          >
            <button
              type="button"
              onClick={() => handleSelectView('today')}
              aria-pressed={activeView === 'today' && selectedDate === todayKolkata}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                activeView === 'today' && selectedDate === todayKolkata
                  ? 'bg-primary text-white shadow-xs font-bold'
                  : 'text-on-surface-variant hover:text-primary hover:bg-white'
              }`}
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => handleSelectView('tomorrow')}
              aria-pressed={activeView === 'tomorrow' || (activeView === 'today' && selectedDate === tomorrowKolkata)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                activeView === 'tomorrow' || (activeView === 'today' && selectedDate === tomorrowKolkata)
                  ? 'bg-primary text-white shadow-xs font-bold'
                  : 'text-on-surface-variant hover:text-primary hover:bg-white'
              }`}
            >
              Tomorrow
            </button>
            <button
              type="button"
              onClick={() => handleSelectView('week')}
              aria-pressed={activeView === 'week'}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                activeView === 'week'
                  ? 'bg-primary text-white shadow-xs font-bold'
                  : 'text-on-surface-variant hover:text-primary hover:bg-white'
              }`}
            >
              This week
            </button>
          </div>

          {/* Date Picker: Specific Date (Whole Box Clickable) or Date Range */}
          {dateMode === 'single' ? (
            <div className="flex items-center gap-2">
              <div
                onClick={() => triggerPicker(singleDateInputRef)}
                className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-teal-50/80 border border-teal-200/80 hover:bg-teal-100/60 hover:border-teal-300 transition-all cursor-pointer shadow-2xs group select-none"
                title="Click anywhere on date to open calendar"
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    triggerPicker(singleDateInputRef);
                  }
                }}
              >
                <span className="material-symbols-outlined text-[16px] text-secondary group-hover:scale-110 transition-transform">
                  calendar_month
                </span>
                <span className="text-xs font-bold text-on-surface">
                  {formatKolkataDate(selectedDate, { day: '2-digit', month: 'short', year: 'numeric' })}
                </span>
                <input
                  ref={singleDateInputRef}
                  type="date"
                  value={selectedDate}
                  onChange={(e) => e.target.value && handleDateChange(e.target.value)}
                  aria-label="Select custom date"
                  className="sr-only"
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  setDateMode('range');
                  handleRangeChange(rangeFrom, rangeTo);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-semibold text-on-surface-variant hover:text-primary hover:bg-teal-50 transition-colors border border-dashed border-teal-200 cursor-pointer"
                title="Filter by custom date range"
              >
                <span className="material-symbols-outlined text-[14px] text-secondary">date_range</span>
                <span>Date Range</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 bg-teal-50/70 p-1 rounded-full border border-teal-200/80 shadow-2xs">
                {/* From Date Box */}
                <div
                  onClick={() => triggerPicker(fromDateInputRef)}
                  className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-white hover:bg-teal-50 transition-all cursor-pointer shadow-2xs group select-none"
                  title="Click to select start date"
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      triggerPicker(fromDateInputRef);
                    }
                  }}
                >
                  <span className="text-[10px] uppercase font-bold text-secondary">From</span>
                  <span className="text-xs font-bold text-on-surface">
                    {formatKolkataDate(rangeFrom, { day: '2-digit', month: 'short', year: 'numeric' })}
                  </span>
                  <input
                    ref={fromDateInputRef}
                    type="date"
                    value={rangeFrom}
                    onChange={(e) => e.target.value && handleRangeChange(e.target.value, rangeTo)}
                    aria-label="From date"
                    className="sr-only"
                  />
                </div>

                <span className="text-xs text-on-surface-variant font-semibold px-0.5">to</span>

                {/* To Date Box */}
                <div
                  onClick={() => triggerPicker(toDateInputRef)}
                  className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-white hover:bg-teal-50 transition-all cursor-pointer shadow-2xs group select-none"
                  title="Click to select end date"
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      triggerPicker(toDateInputRef);
                    }
                  }}
                >
                  <span className="text-[10px] uppercase font-bold text-secondary">To</span>
                  <span className="text-xs font-bold text-on-surface">
                    {formatKolkataDate(rangeTo, { day: '2-digit', month: 'short', year: 'numeric' })}
                  </span>
                  <input
                    ref={toDateInputRef}
                    type="date"
                    value={rangeTo}
                    onChange={(e) => e.target.value && handleRangeChange(rangeFrom, e.target.value)}
                    aria-label="To date"
                    className="sr-only"
                  />
                </div>
              </div>

              {/* Exit Range Mode Button */}
              <button
                type="button"
                onClick={() => {
                  setDateMode('single');
                  handleDateChange(selectedDate);
                }}
                className="p-1.5 rounded-full text-on-surface-variant hover:text-primary hover:bg-teal-50 transition-colors cursor-pointer border border-teal-200"
                title="Exit date range (return to single date)"
                aria-label="Exit date range"
              >
                <span className="material-symbols-outlined text-[15px]">close</span>
              </button>
            </div>
          )}
        </div>

        {/* Doctor, Status, and Search Filters */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="w-full sm:w-48">
            <Select
              value={selectedDoctorId}
              onChange={(e) => {
                setSelectedDoctorId(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by doctor"
            >
              <option value="">All Doctors</option>
              {doctors.map((d) => (
                <option key={d._id} value={d._id}>
                  {d.name} ({d.specialty})
                </option>
              ))}
            </Select>
          </div>

          <div className="w-full sm:w-36">
            <Select
              value={selectedStatus}
              onChange={(e) => {
                setSelectedStatus(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by status"
            >
              <option value="">All Statuses</option>
              <option value="booked">Booked</option>
              <option value="checked_in">Checked in</option>
              <option value="in_consultation">In consultation</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
              <option value="no_show">No show</option>
            </Select>
          </div>

          <div className="w-full sm:w-56">
            <Input
              placeholder="Search patient, code, token..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              leftIcon={<span className="material-symbols-outlined text-[16px] text-secondary">search</span>}
            />
          </div>
        </div>
      </div>

      {/* Appointments Roster Table / Mobile Cards */}
      <Card padding="none" className="overflow-hidden bg-white/90 backdrop-blur-sm border border-teal-100/80 rounded-2xl shadow-sm">
        {isLoading || (isFetching && appointmentsList.length === 0) ? (
          <div className="p-6 flex flex-col gap-3" data-testid="appointments-skeleton">
            {[1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} variant="rectangular" height="48px" className="rounded-xl" />
            ))}
          </div>
        ) : isError ? (
          <div className="p-8 text-center flex flex-col items-center gap-2">
            <span className="material-symbols-outlined text-error text-3xl">error</span>
            <p className="text-xs text-on-surface-variant">Unable to load appointments schedule.</p>
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              Retry
            </Button>
          </div>
        ) : filteredAppointments.length === 0 ? (
          <EmptyState
            icon="event_busy"
            title={getEmptyTitle()}
            description="There are no scheduled visits matching your criteria. Use 'Register Walk-in' to add a patient."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-teal-50/50 border-b border-teal-100 text-on-surface-variant uppercase tracking-wider font-semibold">
                <tr>
                  <th className="py-3 px-4">Time</th>
                  <th className="py-3 px-4">Token</th>
                  <th className="py-3 px-4">Patient</th>
                  <th className="py-3 px-4">Doctor</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>

              {activeView === 'week' ? (
                <>
                  <tbody>
                    {weekDays.map((dayStr) => {
                      const dayAppointments = filteredAppointments.filter((a) => {
                        const apptDate = a.queueDate || getTodayKolkataString(new Date(a.start));
                        return apptDate === dayStr;
                      });

                      return (
                        <React.Fragment key={dayStr}>
                          {/* Day Group Header */}
                          <tr className="bg-teal-50/80 border-y border-teal-100 font-bold text-primary">
                            <td colSpan={7} className="py-2.5 px-4 font-headline text-xs tracking-wide">
                              <div className="flex items-center justify-between">
                                <span className="font-bold">{formatKolkataDayHeader(dayStr, dayAppointments.length)}</span>
                                {dayStr === todayKolkata && (
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-primary text-white">
                                    Today
                                  </span>
                                )}
                              </div>
                            </td>
                          </tr>

                          {/* Slim empty row or Day rows */}
                          {dayAppointments.length === 0 ? (
                            <tr className="bg-white/40 border-b border-teal-50">
                              <td colSpan={7} className="py-2.5 px-4 text-xs text-on-surface-variant italic">
                                No appointments scheduled
                              </td>
                            </tr>
                          ) : (
                            dayAppointments.map((appt) => renderAppointmentRow(appt))
                          )}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                  <tfoot className="bg-teal-50/60 border-t border-teal-200/80 font-semibold text-xs text-primary">
                    <tr>
                      <td colSpan={7} className="py-3 px-4">
                        <div className="flex items-center justify-between">
                          <span data-testid="week-summary-total">
                            Total: {filteredAppointments.length} {filteredAppointments.length === 1 ? 'appointment' : 'appointments'} scheduled this week
                          </span>
                          <span className="text-[11px] text-on-surface-variant font-normal font-mono">
                            {formatKolkataDate(weekDays[0], { day: 'numeric', month: 'short' })} – {formatKolkataDate(weekDays[6], { day: 'numeric', month: 'short', year: 'numeric' })}
                          </span>
                        </div>
                      </td>
                    </tr>
                  </tfoot>
                </>
              ) : (
                <tbody className="divide-y divide-teal-50">
                  {filteredAppointments.map((appt) => renderAppointmentRow(appt))}
                </tbody>
              )}
            </table>

            {/* Load more fallback if pagination totalPages > 1 */}
            {activeView === 'week' && appointmentsData?.pagination?.totalPages && page < appointmentsData.pagination.totalPages && (
              <div className="p-3 bg-teal-50/30 border-t border-teal-100 flex justify-center">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => p + 1)}
                  isLoading={isFetching}
                >
                  Load More Appointments
                </Button>
              </div>
            )}
          </div>
        )}
      </Card>

      {/* Cancel Appointment Modal */}
      <ConfirmModal
        isOpen={cancelModalOpen}
        onClose={() => setCancelModalOpen(false)}
        onConfirm={() => cancelMutation.mutate()}
        title="Cancel Appointment"
        description="Provide a reason for the cancellation record."
        confirmLabel="Confirm Cancellation"
        confirmVariant="danger"
        cancelLabel="Keep Appointment"
        isLoading={cancelMutation.isPending}
      >
        <div className="flex flex-col gap-3 py-1">
          {cancelError && (
            <p className="text-xs text-error bg-error-container/20 p-2.5 rounded-lg">{cancelError}</p>
          )}

          <FormField label="Cancellation Reason" htmlFor="cancel-reason">
            <Input
              id="cancel-reason"
              placeholder="e.g. Patient requested cancellation, medical emergency"
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
            />
          </FormField>
        </div>
      </ConfirmModal>

      {/* Reschedule Appointment Modal */}
      <Modal
        isOpen={rescheduleModalOpen}
        onClose={() => setRescheduleModalOpen(false)}
        title="Reschedule Consultation"
        description={`Pick a new slot for appointment ${appointmentToReschedule?.appointmentCode || ''}.`}
        size="md"
      >
        <div className="flex flex-col gap-4 py-2">
          {rescheduleError && (
            <p className="text-xs text-error bg-error-container/20 p-2.5 rounded-lg">{rescheduleError}</p>
          )}

          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-3 rounded-xl bg-teal-50 border border-teal-100">
            <span className="text-xs font-semibold text-on-surface">Target Date:</span>
            <input
              type="date"
              min={todayKolkata}
              value={rescheduleDate}
              onChange={(e) => {
                setRescheduleDate(e.target.value);
                setRescheduleSlot(null);
              }}
              className="text-xs font-bold text-on-surface bg-white border border-teal-200 rounded-lg px-3 py-1.5 focus:outline-none"
            />
          </div>

          <div>
            <span className="text-xs font-bold text-on-surface mb-2 block">
              Available Consultation Slots:
            </span>
            {isRescheduleSlotsLoading ? (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <Skeleton key={i} variant="rectangular" height="36px" className="rounded-lg" />
                ))}
              </div>
            ) : !rescheduleSlotsData?.slots || rescheduleSlotsData.slots.length === 0 ? (
              <p className="text-xs text-on-surface-variant py-4 text-center italic bg-slate-50 rounded-xl">
                No slots available on this date. Please pick another date.
              </p>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-48 overflow-y-auto p-1">
                {rescheduleSlotsData.slots.map((slot) => {
                  const isSelected = rescheduleSlot?.start === slot.start;
                  return (
                    <button
                      key={slot.start}
                      type="button"
                      onClick={() => setRescheduleSlot(slot)}
                      className={`py-1.5 px-2 text-xs font-mono font-semibold rounded-lg border transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-primary text-white border-primary shadow-xs'
                          : 'bg-white text-on-surface border-slate-200 hover:border-secondary hover:bg-teal-50/40'
                      }`}
                    >
                      {slot.time}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
            <Button variant="ghost" size="sm" onClick={() => setRescheduleModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={!rescheduleSlot}
              isLoading={rescheduleMutation.isPending}
              onClick={() => rescheduleMutation.mutate()}
            >
              Confirm Reschedule
            </Button>
          </div>
        </div>
      </Modal>

      {/* Walk-in Intake Modal */}
      <WalkInModal
        isOpen={walkInOpen}
        onClose={() => setWalkInOpen(false)}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ['appointments'] });
          queryClient.invalidateQueries({ queryKey: ['appointments-summary'] });
        }}
      />

      {/* Digital OPD Pass Modal */}
      {selectedPassAppointment && (
        <Modal
          isOpen={Boolean(selectedPassAppointment)}
          onClose={() => setSelectedPassAppointment(null)}
          title="Digital OPD Queue Pass"
          description="Clinic barcode queue ticket with estimated token position."
          size="sm"
        >
          <div className="py-2 flex justify-center">
            {(() => {
              const docObj = typeof selectedPassAppointment.doctorId === 'object'
                ? (selectedPassAppointment.doctorId as { name?: string; specialty?: string; clinicRoom?: string })
                : null;
              const docName = selectedPassAppointment.doctor?.name || docObj?.name || '—';
              const docSpecialty = selectedPassAppointment.doctor?.specialty || docObj?.specialty || 'General OPD';
              const docRoom = selectedPassAppointment.doctor?.clinicRoom || docObj?.clinicRoom || 'Room 101';
              return (
                <QueuePass
                  variant="live"
                  token={selectedPassAppointment.tokenNumber}
                  appointmentCode={selectedPassAppointment.appointmentCode}
                  doctorName={docName}
                  specialty={docSpecialty}
                  clinicRoom={docRoom}
                  dateTime={formatKolkataDate(selectedPassAppointment.start)}
                  status={formatAppointmentStatus(selectedPassAppointment.status)}
                />
              );
            })()}
          </div>
        </Modal>
      )}
    </div>
  );
}
