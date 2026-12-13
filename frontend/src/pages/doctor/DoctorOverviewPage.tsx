import { useState, useEffect, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, getApiError } from '../../lib/api';
import { useRealtimeStatus } from '../../lib/useRealtime';
import { useDocumentMeta } from '../../lib/seo';
import { formatKolkataTime } from '../../lib/date';
import { formatAppointmentStatus } from '../../lib/labels';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Skeleton } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import { StatusChip, getAppointmentStatusVariant } from '../../components/ui/StatusChip';
import { Tabs } from '../../components/ui/Tabs';
import { Icon } from '../../components/ui/Icon';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import type {
  DoctorProfile,
  TodayQueueData,
  DoctorMySummaryData,
  QueueItem,
  ApiSuccessResponse,
} from '../../types';

export function DoctorOverviewPage() {
  useDocumentMeta(
    'Doctor Overview',
    "Today's consultation schedule, active OPD queue, and clinical performance."
  );

  const queryClient = useQueryClient();
  const { isConnected: isRealtimeConnected } = useRealtimeStatus();

  // Tab visibility tracker
  const [isTabVisible, setIsTabVisible] = useState(() =>
    typeof document !== 'undefined' ? document.visibilityState === 'visible' : true
  );

  useEffect(() => {
    const handleVisibility = () => {
      setIsTabVisible(document.visibilityState === 'visible');
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  // UI state
  const [actionError, setActionError] = useState<string | null>(null);
  const [showCancelled, setShowCancelled] = useState(false);
  const [statsRange, setStatsRange] = useState<'7' | '30' | '90'>('7');
  const [confirmNoShowApt, setConfirmNoShowApt] = useState<QueueItem | null>(null);

  // 1. Fetch current doctor profile
  const { data: doctorProfile, isLoading: isDoctorLoading } = useQuery({
    queryKey: ['doctor-me'],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<DoctorProfile | { doctor: DoctorProfile }>>('/doctors/me');
      const payload = res.data.data;
      return 'doctor' in payload ? payload.doctor : payload;
    },
  });

  const doctorId = doctorProfile?._id;

  // 2. Fetch Live OPD Queue (polled every 15s while tab is visible)
  const {
    data: queueData,
    isLoading: isQueueLoading,
    isError: isQueueError,
    error: queueFetchError,
    refetch: refetchQueue,
  } = useQuery({
    queryKey: ['queue-today', doctorId],
    queryFn: async () => {
      const url = doctorId ? `/queue/today?doctorId=${doctorId}` : '/queue/today';
      const res = await api.get<ApiSuccessResponse<TodayQueueData>>(url);
      return res.data.data;
    },
    enabled: Boolean(doctorId),
    refetchInterval: () => (!isRealtimeConnected && isTabVisible ? 15000 : false),
  });

  // 3. Heartbeat: every 60s while visible and doctor is online
  useEffect(() => {
    if (!doctorProfile?.isOnline || !isTabVisible) return;

    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        api.post('/doctors/me/heartbeat').catch(() => {});
      }
    }, 60000);

    return () => clearInterval(interval);
  }, [doctorProfile?.isOnline, isTabVisible]);

  // 4. Online / Offline toggle mutation
  const toggleOnlineMutation = useMutation({
    mutationFn: async (nextOnline: boolean) => {
      setActionError(null);
      const res = await api.patch<ApiSuccessResponse<{ isOnline: boolean }>>('/doctors/me/online', {
        isOnline: nextOnline,
      });
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['doctor-me'] });
      queryClient.invalidateQueries({ queryKey: ['queue-today'] });
    },
    onError: (err: unknown) => {
      const apiErr = getApiError(err);
      setActionError(apiErr.message);
    },
  });

  // 5. State Machine Mutations: Call In (start), Complete, No-Show
  const startConsultationMutation = useMutation({
    mutationFn: async (appointmentId: string) => {
      setActionError(null);
      const res = await api.post(`/appointments/${appointmentId}/start`);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['queue-today'] });
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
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
      queryClient.invalidateQueries({ queryKey: ['queue-today'] });
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      queryClient.invalidateQueries({ queryKey: ['doctor-my-summary'] });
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
      queryClient.invalidateQueries({ queryKey: ['queue-today'] });
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      queryClient.invalidateQueries({ queryKey: ['doctor-my-summary'] });
    },
    onError: (err: unknown) => {
      const apiErr = getApiError(err);
      setActionError(apiErr.message);
    },
  });

  // 6. Fetch Doctor Summary statistics
  const [mountTimeMs] = useState(() => Date.now());
  const summaryDates = useMemo(() => {
    const days = parseInt(statsRange, 10);
    const to = new Date(mountTimeMs).toISOString();
    const from = new Date(mountTimeMs - days * 24 * 60 * 60 * 1000).toISOString();
    return { from, to };
  }, [statsRange, mountTimeMs]);

  const { data: mySummary, isLoading: isSummaryLoading } = useQuery({
    queryKey: ['doctor-my-summary', statsRange],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<DoctorMySummaryData>>(
        `/reports/my-summary?from=${summaryDates.from}&to=${summaryDates.to}`
      );
      return res.data.data;
    },
    enabled: Boolean(doctorId),
  });

  // Group queue appointments
  const queueItems = queueData?.queue || [];
  const inConsultationItem = queueItems.find((a) => a.status === 'in_consultation');
  const hasActiveConsultation = Boolean(inConsultationItem);

  const waitingItems = queueItems
    .filter((a) => a.status === 'checked_in')
    .sort((a, b) => a.tokenNumber - b.tokenNumber);

  const notArrivedItems = queueItems
    .filter((a) => a.status === 'booked')
    .sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime());

  const finishedItems = queueItems.filter((a) => a.status === 'completed');
  const cancelledAndNoShowItems = queueItems.filter((a) =>
    ['cancelled', 'no_show'].includes(a.status)
  );

  const counts = queueData?.counts || {
    total: 0,
    waiting: 0,
    inConsultation: 0,
    done: 0,
    noShow: 0,
  };

  const getPatientName = (item?: QueueItem | null): string => {
    if (!item) return 'Patient';
    if (item.patient && typeof item.patient === 'object' && item.patient.name) {
      return item.patient.name;
    }
    if (item.patientId && typeof item.patientId === 'object' && item.patientId.name) {
      return item.patientId.name;
    }
    return 'Consultation Patient';
  };

  const canMarkNoShow = (item: QueueItem): boolean => {
    return new Date().getTime() >= new Date(item.start).getTime();
  };

  return (
    <div className="flex flex-col gap-8 pb-12">
      {/* Page Header with Breadcrumbs and Online Toggle */}
      <PageHeader
        title="Overview"
        subtitle="Today's consultations, active OPD queue, and clinical performance."
        breadcrumbs={[
          { label: 'Doctor', href: '/doctor' },
          { label: 'Overview' },
        ]}
        actions={
          <div className="flex items-center gap-3">
            <button
              type="button"
              data-testid="header-online-toggle"
              onClick={() => toggleOnlineMutation.mutate(!doctorProfile?.isOnline)}
              disabled={toggleOnlineMutation.isPending || isDoctorLoading}
              aria-label={`Toggle online status (currently ${doctorProfile?.isOnline ? 'Online' : 'Offline'})`}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer focus-visible:ring-2 focus-visible:ring-secondary ${
                doctorProfile?.isOnline
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-300 shadow-xs hover:bg-emerald-100'
                  : 'bg-white text-on-surface-variant border-slate-200 shadow-xs hover:bg-slate-50'
              }`}
            >
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  doctorProfile?.isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300'
                }`}
                aria-hidden="true"
              />
              <span>{doctorProfile?.isOnline ? 'Online on Duty' : 'Offline'}</span>
            </button>
          </div>
        }
      />

      {/* Global Action Error Alert Banner */}
      {actionError && (
        <div
          role="alert"
          data-testid="queue-action-error"
          className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between gap-3 animate-fadeIn"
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

      {/* Top Stat Cards Grid */}
      <section aria-label="Today summary metrics">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          <StatCard
            title="Today's Patients"
            value={isQueueLoading ? <Skeleton className="h-7 w-12" /> : counts.total}
            icon="group"
          />
          <StatCard
            title="Waiting"
            value={isQueueLoading ? <Skeleton className="h-7 w-12" /> : waitingItems.length}
            icon="hourglass_top"
          />
          <StatCard
            title="In Consultation"
            value={isQueueLoading ? <Skeleton className="h-7 w-12" /> : counts.inConsultation}
            icon="stethoscope"
          />
          <StatCard
            title="Completed"
            value={isQueueLoading ? <Skeleton className="h-7 w-12" /> : counts.done}
            icon="check_circle"
          />
        </div>
      </section>

      {/* Live OPD Queue Main Block */}
      <section aria-label="OPD Consultation Queue" className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold font-headline text-on-surface tracking-tight">
              OPD Consultation Queue
            </h2>
            <p className="text-xs text-on-surface-variant mt-0.5">
              Sequentially managed token admissions for today's clinical timetable.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-on-surface-variant">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" aria-hidden="true" />
            <span>Auto-updating</span>
          </div>
        </div>

        {isQueueLoading ? (
          <Card className="p-6 space-y-4">
            <Skeleton className="h-20 w-full rounded-2xl" />
            <Skeleton className="h-14 w-full rounded-xl" />
            <Skeleton className="h-14 w-full rounded-xl" />
          </Card>
        ) : isQueueError ? (
          <Card className="p-6 text-center text-rose-700 bg-rose-50 border border-rose-200">
            <p className="text-sm font-semibold">Failed to load consultation queue.</p>
            <p className="text-xs text-rose-600 mt-1">
              {(queueFetchError instanceof Error ? queueFetchError.message : null) || 'Please check your connection and retry.'}
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => refetchQueue()}
              className="mt-4"
            >
              Retry
            </Button>
          </Card>
        ) : queueItems.length === 0 ? (
          <EmptyState
            title="No appointments scheduled today"
            description="You have no patient bookings or walk-ins registered in today's OPD timetable."
            icon="event_available"
          />
        ) : (
          <div className="flex flex-col gap-6">
            {/* 1. NOW SERVING SECTION */}
            {inConsultationItem ? (
              <div
                data-testid="now-serving-card"
                className="p-5 sm:p-6 rounded-3xl bg-gradient-to-br from-teal-500/10 via-white to-teal-50 border-2 border-teal-500/30 shadow-md flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <div className="w-14 h-14 rounded-2xl bg-primary text-white flex flex-col items-center justify-center shrink-0 shadow-sm">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-teal-200">
                      TOKEN
                    </span>
                    <span className="text-xl font-bold font-mono leading-none">
                      #{inConsultationItem.tokenNumber}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-teal-700">
                        NOW SERVING
                      </span>
                      <StatusChip label="In Consultation" variant="success" pulse />
                    </div>
                    <h3 className="text-lg font-bold font-headline text-on-surface truncate mt-0.5">
                      {getPatientName(inConsultationItem)}
                    </h3>
                    <p className="text-xs text-on-surface-variant truncate mt-0.5">
                      {inConsultationItem.reason || 'General specialist consultation'} • Started at{' '}
                      {formatKolkataTime(inConsultationItem.start)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 w-full sm:w-auto shrink-0">
                  <Button
                    variant="primary"
                    onClick={() => completeConsultationMutation.mutate(inConsultationItem._id)}
                    isLoading={completeConsultationMutation.isPending}
                    data-testid="complete-consultation-btn"
                    className="w-full sm:w-auto"
                  >
                    <Icon name="check_circle" size="sm" />
                    <span>Complete</span>
                  </Button>
                </div>
              </div>
            ) : (
              <div
                data-testid="now-serving-empty"
                className="p-4 rounded-2xl bg-teal-50/40 border border-teal-100 flex items-center justify-between text-xs text-on-surface-variant"
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-2 h-2 rounded-full bg-slate-300" aria-hidden="true" />
                  <span className="font-medium">No patient currently in consultation.</span>
                </div>
                {waitingItems.length > 0 && (
                  <span className="text-teal-700 font-semibold">
                    {waitingItems.length} patient{waitingItems.length > 1 ? 's' : ''} ready to be called in.
                  </span>
                )}
              </div>
            )}

            {/* 2. WAITING PATIENTS QUEUE */}
            <Card className="p-5 sm:p-6 flex flex-col gap-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold font-headline text-on-surface uppercase tracking-wider">
                    Waiting in Clinic
                  </h3>
                  <span className="px-2 py-0.5 rounded-full text-xs font-bold font-mono bg-teal-100 text-teal-800">
                    {waitingItems.length}
                  </span>
                </div>
                {hasActiveConsultation && waitingItems.length > 0 && (
                  <span className="text-[11px] text-on-surface-variant italic hidden sm:inline">
                    Complete current consultation before calling the next patient.
                  </span>
                )}
              </div>

              {waitingItems.length === 0 ? (
                <p className="text-xs text-on-surface-variant py-4 text-center italic">
                  No checked-in patients currently in the waiting lounge.
                </p>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {waitingItems.map((apt) => {
                    const noShowAllowed = canMarkNoShow(apt);

                    return (
                      <div
                        key={apt._id}
                        data-testid={`queue-waiting-${apt.tokenNumber}`}
                        className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-3.5 rounded-2xl bg-surface-container-low border border-teal-100/70 hover:border-teal-200 transition-colors gap-3"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-teal-100/80 text-teal-900 flex items-center justify-center font-mono font-bold text-sm shrink-0">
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
                              {apt.reason || 'Specialist consultation'} • Scheduled:{' '}
                              {formatKolkataTime(apt.start)} • Approx wait:{' '}
                              <span className="font-semibold text-teal-700">
                                {apt.estimatedWaitMinutes ?? 0} min
                              </span>
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 w-full sm:w-auto shrink-0 justify-end">
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={hasActiveConsultation || startConsultationMutation.isPending}
                            title={
                              hasActiveConsultation
                                ? 'Complete current consultation before calling the next patient.'
                                : 'Call patient in to start consultation'
                            }
                            onClick={() => startConsultationMutation.mutate(apt._id)}
                            data-testid={`call-in-btn-${apt.tokenNumber}`}
                          >
                            <Icon name="play_arrow" size="xs" />
                            <span>Call in</span>
                          </Button>

                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={!noShowAllowed || noShowMutation.isPending}
                            title={
                              noShowAllowed
                                ? 'Mark patient as no-show'
                                : 'No-show can only be marked after the scheduled slot start time.'
                            }
                            onClick={() => setConfirmNoShowApt(apt)}
                            data-testid={`no-show-btn-${apt.tokenNumber}`}
                            className="text-on-surface-variant hover:text-rose-700 text-xs"
                          >
                            <span>Mark no-show</span>
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>

            {/* 3. NOT ARRIVED (BOOKED) SECTION */}
            {notArrivedItems.length > 0 && (
              <Card className="p-5 sm:p-6 flex flex-col gap-4 bg-slate-50/50 border border-slate-200/70">
                <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold font-headline text-on-surface-variant uppercase tracking-wider">
                      Booked (Not Arrived Yet)
                    </h3>
                    <span className="px-2 py-0.5 rounded-full text-xs font-bold font-mono bg-slate-200 text-slate-700">
                      {notArrivedItems.length}
                    </span>
                  </div>
                  <span className="text-[11px] text-on-surface-variant">
                    Awaiting front-desk check-in upon arrival.
                  </span>
                </div>

                <div className="flex flex-col gap-2">
                  {notArrivedItems.map((apt) => {
                    const noShowAllowed = canMarkNoShow(apt);

                    return (
                      <div
                        key={apt._id}
                        data-testid={`queue-booked-${apt.tokenNumber}`}
                        className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-3 rounded-xl bg-white/70 border border-slate-200/60 opacity-80 gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-8 h-8 rounded-lg bg-slate-100 text-on-surface-variant flex items-center justify-center font-mono font-semibold text-xs shrink-0">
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
                              {apt.reason || 'Specialist appointment'} • Slot:{' '}
                              {formatKolkataTime(apt.start)}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={!noShowAllowed || noShowMutation.isPending}
                            title={
                              noShowAllowed
                                ? 'Mark patient as no-show'
                                : 'No-show can only be marked after the scheduled slot start time.'
                            }
                            onClick={() => setConfirmNoShowApt(apt)}
                            className="text-on-surface-variant hover:text-rose-700 text-xs"
                          >
                            <span>Mark no-show</span>
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Card>
            )}

            {/* 4. FINISHED CONSULTATIONS & CANCELLED TOGGLE */}
            <div className="flex flex-col gap-3">
              {finishedItems.length > 0 && (
                <Card className="p-5 flex flex-col gap-3">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                    <h3 className="text-xs font-bold font-headline text-on-surface uppercase tracking-wider">
                      Finished Today ({finishedItems.length})
                    </h3>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    {finishedItems.map((apt) => (
                      <div
                        key={apt._id}
                        className="flex items-center justify-between p-2.5 rounded-xl bg-teal-50/30 border border-teal-100/60"
                      >
                        <div className="flex items-center gap-2 truncate">
                          <span className="font-mono font-bold text-teal-800">
                            #{apt.tokenNumber}
                          </span>
                          <span className="text-on-surface truncate font-medium">
                            {getPatientName(apt)}
                          </span>
                        </div>
                        <StatusChip label="Completed" variant="info" />
                      </div>
                    ))}
                  </div>
                </Card>
              )}

              {/* Show Cancelled & No-show Toggle */}
              {cancelledAndNoShowItems.length > 0 && (
                <div className="flex flex-col gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowCancelled((prev) => !prev)}
                    className="self-start text-xs text-on-surface-variant"
                  >
                    <Icon name={showCancelled ? 'expand_less' : 'expand_more'} size="sm" />
                    <span>
                      {showCancelled ? 'Hide' : 'Show'} cancelled and no-show (
                      {cancelledAndNoShowItems.length})
                    </span>
                  </Button>

                  {showCancelled && (
                    <Card className="p-4 flex flex-col gap-2 bg-slate-50 border border-slate-200 animate-fadeIn">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                        {cancelledAndNoShowItems.map((apt) => (
                          <div
                            key={apt._id}
                            className="flex items-center justify-between p-2 rounded-xl bg-white border border-slate-200"
                          >
                            <div className="flex items-center gap-2 truncate">
                              <span className="font-mono font-semibold text-on-surface-variant">
                                #{apt.tokenNumber}
                              </span>
                              <span className="text-on-surface truncate font-medium">
                                {getPatientName(apt)}
                              </span>
                            </div>
                            <StatusChip
                              label={formatAppointmentStatus(apt.status)}
                              variant={getAppointmentStatusVariant(apt.status)}
                            />
                          </div>
                        ))}
                      </div>
                    </Card>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* "My Statistics" Block */}
      <section aria-label="My Performance Statistics" className="flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold font-headline text-on-surface tracking-tight">
              My Statistics
            </h2>
            <p className="text-xs text-on-surface-variant mt-0.5">
              Consultation volume, turnaround duration, and patient attendance rates.
            </p>
          </div>

          <Tabs
            variant="pill"
            tabs={[
              { id: '7', label: '7 Days' },
              { id: '30', label: '30 Days' },
              { id: '90', label: '90 Days' },
            ]}
            activeTab={statsRange}
            onChange={(id) => setStatsRange(id as '7' | '30' | '90')}
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <Card className="p-4 flex flex-col gap-1">
            <span className="text-xs text-on-surface-variant font-medium">Consultations</span>
            {isSummaryLoading ? (
              <Skeleton className="h-7 w-16" />
            ) : (
              <span className="text-xl font-bold font-mono text-on-surface">
                {mySummary?.completed ?? 0}
              </span>
            )}
            <span className="text-[10px] text-on-surface-variant">
              of {mySummary?.totalAppointments ?? 0} booked
            </span>
          </Card>

          <Card className="p-4 flex flex-col gap-1">
            <span className="text-xs text-on-surface-variant font-medium">Avg Duration</span>
            {isSummaryLoading ? (
              <Skeleton className="h-7 w-16" />
            ) : (
              <span className="text-xl font-bold font-mono text-primary">
                {mySummary?.avgConsultationMinutes ?? 15} min
              </span>
            )}
            <span className="text-[10px] text-on-surface-variant">per patient consultation</span>
          </Card>

          <Card className="p-4 flex flex-col gap-1">
            <span className="text-xs text-on-surface-variant font-medium">Completion Rate</span>
            {isSummaryLoading ? (
              <Skeleton className="h-7 w-16" />
            ) : (
              <span className="text-xl font-bold font-mono text-emerald-700">
                {mySummary?.totalAppointments
                  ? `${Math.round(((mySummary.completed || 0) / mySummary.totalAppointments) * 100)}%`
                  : '100%'}
              </span>
            )}
            <span className="text-[10px] text-on-surface-variant">completed vs scheduled</span>
          </Card>

          <Card className="p-4 flex flex-col gap-1">
            <span className="text-xs text-on-surface-variant font-medium">No-Show Rate</span>
            {isSummaryLoading ? (
              <Skeleton className="h-7 w-16" />
            ) : (
              <span className="text-xl font-bold font-mono text-rose-700">
                {mySummary?.noShowRate ?? 0}%
              </span>
            )}
            <span className="text-[10px] text-on-surface-variant">missed consultation slots</span>
          </Card>
        </div>
      </section>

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
              )}) as a no-show? This action will record an absence activity and update clinic statistics.`
            : ''
        }
        confirmLabel="Mark No-Show"
        confirmVariant="danger"
        isLoading={noShowMutation.isPending}
      />
    </div>
  );
}
