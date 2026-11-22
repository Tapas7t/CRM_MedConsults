import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, getApiError } from '../../lib/api';
import { useDocumentMeta } from '../../lib/seo';
import {
  getTodayKolkataString,
  formatKolkataTime,
  getRelativeTime,
} from '../../lib/date';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Avatar } from '../../components/ui/Avatar';
import { Skeleton } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import { WalkInModal } from './WalkInModal';
import { NewLeadModal } from './NewLeadModal';
import type {
  DoctorPublic,
  Appointment,
  TaskItem,
  Lead,
  AppointmentsSummaryData,
  ApiSuccessResponse,
} from '../../types';

export function StaffOverviewPage() {
  useDocumentMeta(
    'Reception Desk Overview',
    'Live clinic check-ins, OPD queue management, and daily task workflow for MedConsults reception.'
  );

  const queryClient = useQueryClient();
  const todayKolkata = getTodayKolkataString();

  // Modals state
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [newLeadOpen, setNewLeadOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // 1. Visibility-aware Polling: poll every 30s only while document is visible
  const [isTabVisible, setIsTabVisible] = useState(!document.hidden);
  useEffect(() => {
    const handleVisibility = () => {
      setIsTabVisible(!document.hidden);
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  const refetchInterval = isTabVisible ? 30 * 1000 : false;

  // 2. Fetch Today's Appointments Summary
  const { data: apptSummary, isLoading: isSummaryLoading } = useQuery({
    queryKey: ['appointments-summary', todayKolkata],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<AppointmentsSummaryData>>(
        `/appointments/summary?date=${todayKolkata}`
      );
      return res.data.data;
    },
    refetchInterval,
  });

  // 3. Fetch Today's Appointments List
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

  // 4. Fetch Tasks Due Today
  const { data: todayTasks = [], isLoading: isTasksLoading } = useQuery({
    queryKey: ['tasks', 'today'],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<{ tasks: TaskItem[] }>>('/tasks?tab=today&limit=20');
      return res.data.data.tasks || [];
    },
    refetchInterval,
  });

  // 5. Fetch Doctors with Online Status
  const { data: doctors = [] } = useQuery({
    queryKey: ['doctors', 'status'],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<{ doctors: DoctorPublic[] }>>('/doctors');
      return res.data.data.doctors || [];
    },
    refetchInterval,
  });

  // 6. Fetch Recent Leads
  const { data: recentLeads = [] } = useQuery({
    queryKey: ['leads', 'recent'],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<{ leads: Lead[] }>>('/leads?limit=5');
      return res.data.data.leads || [];
    },
    refetchInterval,
  });

  // 7. Check-in Appointment Mutation
  const checkInMutation = useMutation({
    mutationFn: async (appointmentId: string) => {
      setActionError(null);
      const res = await api.post<ApiSuccessResponse<{ appointment: Appointment }>>(
        `/appointments/${appointmentId}/check-in`
      );
      return res.data.data.appointment;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['appointments-today'] });
      queryClient.invalidateQueries({ queryKey: ['appointments-summary'] });
    },
    onError: (err: any) => {
      const apiErr = getApiError(err);
      setActionError(apiErr.message);
    },
  });

  // 8. Complete / Reopen Task Mutation (Optimistic)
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
    },
  });

  // Calculated stats
  const totalAppointmentsToday = apptSummary?.counts?.total ?? todayAppointments.length;
  const waitingWalkIns = todayAppointments.filter(
    (a) => a.isWalkIn && a.status === 'checked_in'
  ).length;
  const followUpsDueCount = todayTasks.filter((t) => t.status === 'pending').length;

  return (
    <div className="flex flex-col gap-8 pb-12">
      {/* Page Header with Action Buttons */}
      <PageHeader
        title="Reception Desk Overview"
        subtitle="Live clinic OPD queue, daily appointments roster, and pending front-desk tasks."
        actions={
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              onClick={() => setNewLeadOpen(true)}
              leftIcon={<span className="material-symbols-outlined text-[18px]">person_add</span>}
            >
              New Lead
            </Button>
            <Button
              variant="primary"
              onClick={() => setWalkInOpen(true)}
              leftIcon={<span className="material-symbols-outlined text-[18px]">confirmation_number</span>}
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

      {/* 4 Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Appointments Today"
          value={isSummaryLoading ? '...' : totalAppointmentsToday}
          icon="event"
        />
        <StatCard
          title="Walk-ins Waiting"
          value={isApptsLoading ? '...' : waitingWalkIns}
          icon="groups"
        />
        <StatCard
          title="Tasks Due Today"
          value={isTasksLoading ? '...' : followUpsDueCount}
          icon="task_alt"
        />
        <StatCard
          title="Recent Inquiries"
          value={recentLeads.length}
          icon="call_received"
        />
      </div>

      {/* Main Grid: Appointments Table + Right Column */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column (8 cols): Today's Appointments */}
        <div className="lg:col-span-8 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h2 className="font-headline text-lg font-bold text-[#0F292B]">
                Today&apos;s Appointments
              </h2>
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-teal-50 border border-teal-100 text-[#0D3B3E]">
                {todayAppointments.length} scheduled
              </span>
            </div>
            <Link
              to="/staff/appointments"
              className="text-xs font-bold text-[#3FA396] hover:text-[#0D3B3E] transition-colors inline-flex items-center gap-1"
            >
              <span>Full schedule</span>
              <span className="material-symbols-outlined text-sm">arrow_forward</span>
            </Link>
          </div>

          <Card padding="none" className="overflow-hidden">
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
                <p className="text-xs text-[#4A6062]">Failed to load today&apos;s appointments roster.</p>
                <Button variant="outline" size="sm" onClick={() => refetchAppts()}>
                  Retry
                </Button>
              </div>
            ) : todayAppointments.length === 0 ? (
              <EmptyState
                icon="event_busy"
                title="No appointments scheduled for today"
                description="Use the buttons above to register a desk walk-in or schedule a new patient appointment."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-teal-50/50 border-b border-teal-100/60 text-[#4A6062] uppercase tracking-wider font-semibold">
                    <tr>
                      <th className="py-3 px-4">Time</th>
                      <th className="py-3 px-4">Token</th>
                      <th className="py-3 px-4">Patient</th>
                      <th className="py-3 px-4">Doctor</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-teal-50">
                    {todayAppointments.map((appt) => {
                      const patientObj = typeof appt.patientId === 'object' ? appt.patientId : null;
                      const doctorObj = typeof appt.doctorId === 'object' ? appt.doctorId : null;
                      const patientName = patientObj?.name || 'Patient';
                      const doctorName = (doctorObj as any)?.userId?.name || (doctorObj as any)?.name || 'Doctor';
                      const room = doctorObj?.clinicRoom || 'Room 101';

                      const statusVariants: Record<string, 'success' | 'warning' | 'info' | 'neutral' | 'error' | 'teal'> = {
                        booked: 'info',
                        checked_in: 'success',
                        in_consultation: 'teal',
                        completed: 'neutral',
                        cancelled: 'error',
                        no_show: 'warning',
                      };

                      return (
                        <tr key={appt._id} className="hover:bg-teal-50/30 transition-colors">
                          <td className="py-3 px-4 font-mono font-medium text-[#0F292B]">
                            {formatKolkataTime(appt.start)}
                          </td>
                          <td className="py-3 px-4 font-headline font-bold text-[#0D3B3E]">
                            #{String(appt.tokenNumber).padStart(2, '0')}
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-bold text-[#0F292B]">{patientName}</div>
                            {patientObj?.patientCode && (
                              <div className="text-[11px] text-[#4A6062]">{patientObj.patientCode}</div>
                            )}
                          </td>
                          <td className="py-3 px-4 text-[#4A6062]">
                            <div>{doctorName}</div>
                            <div className="text-[11px]">{room}</div>
                          </td>
                          <td className="py-3 px-4">
                            <Badge variant={statusVariants[appt.status] || 'neutral'} size="sm">
                              {appt.status.replace('_', ' ')}
                            </Badge>
                          </td>
                          <td className="py-3 px-4 text-right">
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
                              <span className="text-[11px] text-[#4A6062] italic">—</span>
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

        {/* Right Column (4 cols): Online Doctors & Tasks */}
        <div className="lg:col-span-4 flex flex-col gap-6">
          {/* Doctors Online Card */}
          <Card padding="md" className="flex flex-col gap-3">
            <div className="flex items-center justify-between border-b border-teal-100/60 pb-2.5">
              <span className="font-headline text-sm font-bold text-[#0F292B] flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span>Clinicians on Duty</span>
              </span>
              <span className="text-xs text-[#4A6062]">
                {doctors.filter((d) => d.isOnline).length} Active
              </span>
            </div>

            <div className="flex flex-col gap-2.5">
              {doctors.slice(0, 4).map((doc) => (
                <div
                  key={doc._id}
                  className="flex items-center justify-between p-2 rounded-xl bg-teal-50/40 border border-teal-100/40"
                >
                  <div className="flex items-center gap-2.5">
                    <Avatar name={doc.name} size="sm" />
                    <div>
                      <p className="text-xs font-bold text-[#0F292B]">{doc.name}</p>
                      <p className="text-[11px] text-[#4A6062]">{doc.specialty} • {doc.clinicRoom || 'Room 101'}</p>
                    </div>
                  </div>
                  <Badge variant={doc.isOnline ? 'success' : 'neutral'} size="sm">
                    {doc.isOnline ? 'Online' : 'Offline'}
                  </Badge>
                </div>
              ))}
            </div>
          </Card>

          {/* Tasks Due Today Checklist */}
          <Card padding="md" className="flex flex-col gap-3">
            <div className="flex items-center justify-between border-b border-teal-100/60 pb-2.5">
              <span className="font-headline text-sm font-bold text-[#0F292B]">
                My Tasks Today
              </span>
              <Link
                to="/staff/tasks"
                className="text-xs font-bold text-[#3FA396] hover:text-[#0D3B3E] transition-colors"
              >
                View all
              </Link>
            </div>

            {isTasksLoading ? (
              <div className="flex flex-col gap-2">
                <Skeleton variant="text" width="100%" />
                <Skeleton variant="text" width="80%" />
              </div>
            ) : todayTasks.length === 0 ? (
              <p className="text-xs text-[#4A6062] py-2 italic text-center">
                All daily tasks completed.
              </p>
            ) : (
              <div className="flex flex-col gap-2 max-h-56 overflow-y-auto">
                {todayTasks.slice(0, 5).map((task) => {
                  const isCompleted = task.status === 'completed';
                  return (
                    <label
                      key={task._id}
                      className="flex items-start gap-2.5 p-2 rounded-lg hover:bg-teal-50/40 cursor-pointer transition-colors"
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
                        className="mt-0.5 rounded text-[#0D3B3E] focus:ring-teal-500"
                      />
                      <div className="flex flex-col flex-1">
                        <span
                          className={`text-xs font-medium text-[#0F292B] ${
                            isCompleted ? 'line-through text-[#4A6062]/60' : ''
                          }`}
                        >
                          {task.title}
                        </span>
                        {task.priority && (
                          <span className="text-[10px] uppercase font-semibold text-[#4A6062]">
                            Priority: {task.priority}
                          </span>
                        )}
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
          </Card>

          {/* Recent Inquiries Strip */}
          <Card padding="md" className="flex flex-col gap-3">
            <div className="flex items-center justify-between border-b border-teal-100/60 pb-2.5">
              <span className="font-headline text-sm font-bold text-[#0F292B]">
                Recent Inquiries
              </span>
              <Link
                to="/staff/leads"
                className="text-xs font-bold text-[#3FA396] hover:text-[#0D3B3E] transition-colors"
              >
                Pipeline
              </Link>
            </div>

            <div className="flex flex-col gap-2">
              {recentLeads.slice(0, 4).map((lead) => (
                <div
                  key={lead._id}
                  className="flex items-center justify-between text-xs py-1.5 border-b border-teal-50 last:border-none"
                >
                  <div>
                    <p className="font-bold text-[#0F292B]">{lead.name}</p>
                    <p className="text-[11px] text-[#4A6062]">{lead.phone}</p>
                  </div>
                  <div className="text-right flex flex-col items-end gap-0.5">
                    <Badge variant="teal" size="sm">
                      {lead.source}
                    </Badge>
                    <span className="text-[10px] text-[#4A6062]">
                      {getRelativeTime(lead.createdAt)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      {/* Modals */}
      <WalkInModal isOpen={walkInOpen} onClose={() => setWalkInOpen(false)} />
      <NewLeadModal isOpen={newLeadOpen} onClose={() => setNewLeadOpen(false)} />
    </div>
  );
}
