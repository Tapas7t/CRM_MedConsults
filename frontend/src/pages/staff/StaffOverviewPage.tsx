import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, getApiError } from '../../lib/api';
import { useDocumentMeta } from '../../lib/seo';
import {
  getTodayKolkataString,
  formatKolkataTime,
} from '../../lib/date';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Skeleton } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import { StatusChip, getAppointmentStatusVariant, getTaskPriorityVariant } from '../../components/ui/StatusChip';
import { Icon } from '../../components/ui/Icon';
import { formatAppointmentStatus, formatTaskPriority } from '../../lib/labels';
import { useRealtime } from '../../lib/useRealtime';
import { WalkInModal } from './WalkInModal';
import { NewLeadModal } from './NewLeadModal';
import type {
  Appointment,
  TaskItem,
  ApiSuccessResponse,
} from '../../types';

export function StaffOverviewPage() {
  useDocumentMeta(
    'Reception Desk Overview',
    "Today's appointments, walk-ins and front-desk tasks for MedConsults reception."
  );

  const queryClient = useQueryClient();
  const todayKolkata = getTodayKolkataString();

  // Modals state
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [newLeadOpen, setNewLeadOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // 1. Visibility-aware Polling: poll every 30s only while document is visible and realtime disconnected
  const { isConnected: isRealtimeConnected } = useRealtime();
  const [isTabVisible, setIsTabVisible] = useState(!document.hidden);
  useEffect(() => {
    const handleVisibility = () => {
      setIsTabVisible(!document.hidden);
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  const refetchInterval = isRealtimeConnected || !isTabVisible ? false : 30 * 1000;

  // 2. Fetch Today's Appointments List (used as single source of truth for today's count)
  const {
    data: todayAppointments = [],
    isLoading: isApptsLoading,
    isError: isApptsError,
    refetch: refetchAppts,
  } = useQuery({
    queryKey: ['appointments-today', todayKolkata],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<{ appointments: Appointment[] }>>(
        `/appointments?date=${todayKolkata}&limit=50`
      );
      return res.data.data.appointments || [];
    },
    refetchInterval,
  });

  // 3. Fetch Tasks Due Today
  const { data: todayTasks = [], isLoading: isTasksLoading } = useQuery({
    queryKey: ['tasks', 'today'],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<{ tasks: TaskItem[] }>>('/tasks?tab=today&limit=20');
      return res.data.data.tasks || [];
    },
    refetchInterval,
  });

  // 4. Fetch New Inquiries Count (stage=new)
  const { data: newLeadsData, isLoading: isLeadsLoading } = useQuery({
    queryKey: ['leads-new-count'],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<{ pagination?: { total?: number }; leads?: unknown[] }>>(
        '/leads?stage=new&limit=1'
      );
      return res.data.data;
    },
    refetchInterval,
  });

  // 5. Check-in Appointment Mutation
  const checkInMutation = useMutation({
    mutationFn: async (appointmentId: string) => {
      setActionError(null);
      const res = await api.post<ApiSuccessResponse<{ appointment: Appointment }>>(
        `/appointments/${appointmentId}/check-in`
      );
      return res.data.data.appointment;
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

  // 6. Complete / Reopen Task Mutation (Optimistic)
  const toggleTaskMutation = useMutation({
    mutationFn: async ({ taskId, isCompleted }: { taskId: string; isCompleted: boolean }) => {
      const endpoint = isCompleted ? `/tasks/${taskId}/reopen` : `/tasks/${taskId}/complete`;
      const res = await api.post<ApiSuccessResponse<{ task: TaskItem }>>(endpoint);
      return res.data.data.task;
    },
    onMutate: async ({ taskId, isCompleted }) => {
      await queryClient.cancelQueries({ queryKey: ['tasks', 'today'] });
      const previous = queryClient.getQueryData<TaskItem[]>(['tasks', 'today']);
      if (previous) {
        queryClient.setQueryData<TaskItem[]>(['tasks', 'today'], (old = []) =>
          old.map((t) =>
            t._id === taskId
              ? { ...t, status: isCompleted ? 'pending' : 'completed' }
              : t
          )
        );
      }
      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(['tasks', 'today'], context.previous);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['tasks', 'today'] });
      queryClient.invalidateQueries({ queryKey: ['tasks-due-today'] });
    },
  });

  // Calculated stats
  const activeAppointmentsToday = todayAppointments.filter(
    (a) => a.status !== 'cancelled' && a.status !== 'no_show'
  );
  const waitingWalkIns = todayAppointments.filter(
    (a) => a.isWalkIn && a.status === 'checked_in'
  ).length;
  const followUpsDueCount = todayTasks.filter((t) => t.status !== 'completed').length;
  const newInquiriesCount = newLeadsData?.pagination?.total ?? 0;

  // Sort appointments: active first, then cancelled & no_show at the bottom
  const sortedTodayAppointments = [...todayAppointments].sort((a, b) => {
    const isInactiveA = a.status === 'cancelled' || a.status === 'no_show';
    const isInactiveB = b.status === 'cancelled' || b.status === 'no_show';
    if (isInactiveA !== isInactiveB) return isInactiveA ? 1 : -1;
    return new Date(a.start).getTime() - new Date(b.start).getTime();
  });

  return (
    <div className="flex flex-col gap-6 pb-12">
      {/* Page Header with Action Buttons */}
      <PageHeader
        title="Overview"
        subtitle="Today's appointments, walk-ins and front-desk tasks"
        actions={
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              onClick={() => setNewLeadOpen(true)}
              leftIcon={<Icon name="person_add" size="sm" className="text-secondary" />}
            >
              New Lead
            </Button>
            <Button
              variant="primary"
              onClick={() => setWalkInOpen(true)}
              leftIcon={<Icon name="confirmation_number" size="sm" />}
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
          <button
            onClick={() => setActionError(null)}
            className="text-error font-bold hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 4 Stat Cards in one row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Appointments Today"
          value={isApptsLoading ? <Skeleton variant="text" width="48px" height="28px" /> : activeAppointmentsToday.length}
          icon="event"
          to="/staff/appointments?view=today"
        />
        <StatCard
          title="Walk-ins Waiting"
          value={isApptsLoading ? <Skeleton variant="text" width="48px" height="28px" /> : waitingWalkIns}
          icon="groups"
          to="/staff/appointments?view=today"
        />
        <StatCard
          title="Tasks Due Today"
          value={isTasksLoading ? <Skeleton variant="text" width="48px" height="28px" /> : followUpsDueCount}
          icon="task_alt"
          to="/staff/tasks?tab=today"
        />
        <StatCard
          title="New Inquiries"
          value={isLeadsLoading ? <Skeleton variant="text" width="48px" height="28px" /> : newInquiriesCount}
          icon="mark_email_unread"
          to="/staff/leads"
        />
      </div>

      {/* Main Grid: Appointments Table (Primary 8 cols) + My Tasks Today (Compact 4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column (8 cols): Today's Appointments */}
        <div className="lg:col-span-8 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h2 className="font-headline text-lg font-bold text-on-surface">
                Today&apos;s Appointments
              </h2>
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-teal-50 border border-teal-100 text-primary">
                {activeAppointmentsToday.length} scheduled
              </span>
            </div>
            <Link
              to="/staff/appointments"
              className="text-xs font-bold text-secondary hover:text-primary transition-colors inline-flex items-center gap-1"
            >
              <span>Full schedule</span>
              <span className="material-symbols-outlined text-sm">arrow_forward</span>
            </Link>
          </div>

          <Card padding="none" className="overflow-hidden bg-white/90 backdrop-blur-sm border border-teal-100/80 rounded-2xl shadow-sm">
            {isApptsLoading ? (
              <div className="p-6 flex flex-col gap-4">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="flex items-center justify-between gap-4">
                    <Skeleton variant="text" width="80px" />
                    <Skeleton variant="text" width="160px" />
                    <Skeleton variant="text" width="120px" />
                    <Skeleton variant="rectangular" width="80px" height="32px" className="rounded-lg" />
                  </div>
                ))}
              </div>
            ) : isApptsError ? (
              <div className="p-8 text-center flex flex-col items-center gap-2">
                <span className="material-symbols-outlined text-error text-3xl">error</span>
                <p className="text-xs text-on-surface-variant">Failed to load today&apos;s appointments roster.</p>
                <Button variant="outline" size="sm" onClick={() => refetchAppts()}>
                  Retry
                </Button>
              </div>
            ) : todayAppointments.length === 0 ? (
              <div className="p-6 flex flex-col items-center justify-center text-center">
                <EmptyState
                  icon="event_busy"
                  title="No appointments scheduled for today"
                  description="Register a walk-in or schedule a new appointment."
                  className="!p-6 !sm:p-6 !max-w-md w-full !border-none !bg-transparent"
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-teal-50/50 border-b border-teal-100/60 text-on-surface-variant uppercase tracking-wider font-semibold">
                    <tr>
                      <th className="py-2.5 px-4">Time</th>
                      <th className="py-2.5 px-4">Token</th>
                      <th className="py-2.5 px-4">Patient</th>
                      <th className="py-2.5 px-4">Doctor</th>
                      <th className="py-2.5 px-4">Status</th>
                      <th className="py-2.5 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-teal-50">
                    {sortedTodayAppointments.map((appt) => {
                      const patientObj = typeof appt.patientId === 'object' ? appt.patientId : null;
                      const doctorObj = typeof appt.doctorId === 'object' ? appt.doctorId : null;
                      const patientName = patientObj?.name || 'Patient';
                      const doctorName = (doctorObj as { userId?: { name?: string }; name?: string } | null)?.userId?.name || doctorObj?.name || 'Doctor';
                      const room = doctorObj?.clinicRoom || 'Room 101';
                      const isInactive = appt.status === 'cancelled' || appt.status === 'no_show';

                      return (
                        <tr
                          key={appt._id}
                          className={`h-14 transition-colors ${
                            isInactive ? 'opacity-60 bg-slate-50/50' : 'hover:bg-teal-50/30'
                          }`}
                        >
                          <td className="py-2.5 px-4 font-mono font-medium text-on-surface">
                            {formatKolkataTime(appt.start)}
                          </td>
                          <td className="py-2.5 px-4 font-headline font-bold text-primary">
                            #{String(appt.tokenNumber).padStart(2, '0')}
                          </td>
                          <td className="py-2.5 px-4">
                            <div className="font-bold text-on-surface">{patientName}</div>
                            {patientObj?.patientCode && (
                              <div className="text-[11px] text-on-surface-variant">{patientObj.patientCode}</div>
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-on-surface-variant">
                            <div>{doctorName}</div>
                            <div className="text-[11px]">{room}</div>
                          </td>
                          <td className="py-2.5 px-4">
                            <StatusChip
                              label={formatAppointmentStatus(appt.status)}
                              variant={getAppointmentStatusVariant(appt.status)}
                              size="sm"
                              pulse={appt.status === 'checked_in' || appt.status === 'in_consultation'}
                            />
                          </td>
                          <td className="py-2.5 px-4 text-right">
                            {appt.status === 'booked' ? (
                              <Button
                                variant="outline"
                                size="sm"
                                isLoading={checkInMutation.isPending && checkInMutation.variables === appt._id}
                                onClick={() => checkInMutation.mutate(appt._id)}
                                leftIcon={<span className="material-symbols-outlined text-sm">how_to_reg</span>}
                              >
                                Check In
                              </Button>
                            ) : (
                              <span className="text-[11px] text-on-surface-variant italic">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>

        {/* Right Column (4 cols): Compact "My Tasks Today" List */}
        <div className="lg:col-span-4 flex flex-col gap-6">
          <Card padding="md" className="flex flex-col gap-3 bg-white/90 backdrop-blur-sm border border-teal-100/80 rounded-2xl shadow-sm">
            <div className="flex items-center justify-between border-b border-teal-100/60 pb-2.5">
              <div className="flex items-center gap-2">
                <span className="font-headline text-sm font-bold text-on-surface">
                  My Tasks Today
                </span>
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-teal-50 border border-teal-100 text-primary">
                  {followUpsDueCount}
                </span>
              </div>
              <Link
                to="/staff/tasks"
                className="text-xs font-bold text-secondary hover:text-primary transition-colors"
              >
                View all
              </Link>
            </div>

            {isTasksLoading ? (
              <div className="flex flex-col gap-2 p-2">
                <Skeleton variant="text" width="100%" />
                <Skeleton variant="text" width="80%" />
                <Skeleton variant="text" width="90%" />
              </div>
            ) : todayTasks.length === 0 ? (
              <p className="text-xs text-on-surface-variant py-4 italic text-center">
                All daily tasks completed.
              </p>
            ) : (
              <div className="flex flex-col gap-2 max-h-80 overflow-y-auto">
                {todayTasks.slice(0, 6).map((task) => {
                  const isCompleted = task.status === 'completed';
                  return (
                    <label
                      key={task._id}
                      className="flex items-start gap-2.5 p-2 rounded-lg hover:bg-teal-50/40 cursor-pointer transition-colors border border-transparent hover:border-teal-100/60"
                    >
                      <input
                        type="checkbox"
                        checked={isCompleted}
                        onChange={() =>
                          toggleTaskMutation.mutate({
                            taskId: task._id,
                            isCompleted,
                          })
                        }
                        className="mt-0.5 rounded text-primary focus:ring-teal-500"
                      />
                      <div className="flex flex-col flex-1 min-w-0">
                        <span
                          className={`text-xs font-medium text-on-surface truncate ${
                            isCompleted ? 'line-through text-on-surface-variant/60' : ''
                          }`}
                        >
                          {task.title}
                        </span>
                        {task.priority && (
                          <div className="mt-1">
                            <StatusChip
                              label={formatTaskPriority(task.priority)}
                              variant={getTaskPriorityVariant(task.priority)}
                              size="sm"
                            />
                          </div>
                        )}
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* Modals */}
      <WalkInModal isOpen={walkInOpen} onClose={() => setWalkInOpen(false)} />
      <NewLeadModal isOpen={newLeadOpen} onClose={() => setNewLeadOpen(false)} />
    </div>
  );
}
