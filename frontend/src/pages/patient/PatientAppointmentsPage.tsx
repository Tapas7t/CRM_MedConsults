import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api, getApiError } from '../../lib/api';
import { useDocumentMeta } from '../../lib/seo';
import {
  formatKolkataDate,
  formatKolkataTime,
  getTodayKolkataString,
  getKolkataHour,
} from '../../lib/date';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Tabs } from '../../components/ui/Tabs';
import { Modal } from '../../components/ui/Modal';
import { Skeleton } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import type {
  Appointment,
  Slot,
  DoctorSlotsResponse,
  ApiSuccessResponse,
  AppointmentDoctorInfo,
} from '../../types';

export function PatientAppointmentsPage() {
  useDocumentMeta('My Appointments', 'Manage your in-clinic consultations, reschedule dates, and view digital OPD passes.');

  const [activeTab, setActiveTab] = useState<'upcoming' | 'past' | 'cancelled'>('upcoming');
  const queryClient = useQueryClient();

  // Cancel Modal State
  const [cancellingAppointment, setCancellingAppointment] = useState<Appointment | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelError, setCancelError] = useState<string | null>(null);

  // Reschedule Modal State
  const [reschedulingAppointment, setReschedulingAppointment] = useState<Appointment | null>(null);
  const todayKolkata = getTodayKolkataString();
  const [rescheduleDate, setRescheduleDate] = useState<string>(todayKolkata);
  const [rescheduleSlot, setRescheduleSlot] = useState<Slot | null>(null);
  const [rescheduleError, setRescheduleError] = useState<string | null>(null);

  // Fetch appointments for patient
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['appointments', 'patient-list'],
    queryFn: async () => {
      const res = await api.get<
        ApiSuccessResponse<{
          appointments: Appointment[];
        }>
      >('/appointments?limit=100');
      return res.data.data;
    },
  });

  const appointments = data?.appointments || [];

  // Filter by tab
  const upcomingList = appointments.filter(
    (a) => a.status === 'booked' || a.status === 'checked_in' || a.status === 'in_consultation'
  );
  const pastList = appointments.filter(
    (a) => a.status === 'completed' || a.status === 'no_show'
  );
  const cancelledList = appointments.filter((a) => a.status === 'cancelled');

  const displayedList =
    activeTab === 'upcoming'
      ? upcomingList
      : activeTab === 'past'
      ? pastList
      : cancelledList;

  // Cancel mutation
  const cancelMutation = useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason?: string }) => {
      await api.post(`/appointments/${id}/cancel`, {
        reason: reason?.trim() || undefined,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      setCancellingAppointment(null);
      setCancelReason('');
      setCancelError(null);
    },
    onError: (err: unknown) => {
      const apiErr = getApiError(err);
      setCancelError(apiErr.message || 'Unable to cancel appointment at this time.');
    },
  });

  // Query slots for doctor when rescheduling
  const resDoctorId =
    reschedulingAppointment && typeof reschedulingAppointment.doctorId === 'object'
      ? reschedulingAppointment.doctorId._id
      : typeof reschedulingAppointment?.doctorId === 'string'
      ? reschedulingAppointment.doctorId
      : undefined;

  const { data: rescheduleSlotsData, isLoading: isRescheduleSlotsLoading } = useQuery({
    queryKey: ['doctor-slots', resDoctorId, rescheduleDate],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<DoctorSlotsResponse>>(
        `/doctors/${resDoctorId}/slots?date=${rescheduleDate}`
      );
      return res.data.data;
    },
    enabled: Boolean(resDoctorId && rescheduleDate && Boolean(reschedulingAppointment)),
  });

  // Reschedule mutation
  const rescheduleMutation = useMutation({
    mutationFn: async ({ id, start }: { id: string; start: string }) => {
      await api.post(`/appointments/${id}/reschedule`, { start });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      setReschedulingAppointment(null);
      setRescheduleSlot(null);
      setRescheduleError(null);
    },
    onError: (err: unknown) => {
      const apiErr = getApiError(err);
      setRescheduleError(apiErr.message || 'Unable to reschedule appointment.');
    },
  });

  const tabItems = [
    { id: 'upcoming', label: `Upcoming (${upcomingList.length})` },
    { id: 'past', label: `Past Visits (${pastList.length})` },
    { id: 'cancelled', label: `Cancelled (${cancelledList.length})` },
  ];

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'booked':
        return <Badge variant="primary" size="sm">CONFIRMED</Badge>;
      case 'checked_in':
        return <Badge variant="teal" size="sm">CHECKED IN</Badge>;
      case 'in_consultation':
        return <Badge variant="info" size="sm">IN CONSULTATION</Badge>;
      case 'completed':
        return <Badge variant="success" size="sm">COMPLETED</Badge>;
      case 'cancelled':
        return <Badge variant="neutral" size="sm">CANCELLED</Badge>;
      case 'no_show':
        return <Badge variant="warning" size="sm">NO SHOW</Badge>;
      default:
        return <Badge variant="primary" size="sm">{status.toUpperCase()}</Badge>;
    }
  };

  const slots = rescheduleSlotsData?.slots || [];
  const morningSlots = slots.filter((s) => getKolkataHour(s.start) < 12);
  const afternoonSlots = slots.filter((s) => {
    const h = getKolkataHour(s.start);
    return h >= 12 && h < 16;
  });
  const eveningSlots = slots.filter((s) => getKolkataHour(s.start) >= 16);

  return (
    <div className="flex flex-col gap-6 max-w-5xl mx-auto w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-2xl sm:text-3xl font-bold text-on-surface tracking-tight">
            Consultation Appointments
          </h1>
          <p className="text-xs sm:text-sm text-on-surface-variant mt-1">
            Review confirmed doctor visits, reschedule consultation dates, and download digital OPD passes.
          </p>
        </div>

        <Link to="/doctors">
          <Button variant="primary" size="md" className="gap-2 self-start sm:self-auto">
            <span className="material-symbols-outlined text-lg">add</span>
            <span>Book new slot</span>
          </Button>
        </Link>
      </div>

      {/* Tabs */}
      <Tabs
        tabs={tabItems}
        activeTab={activeTab}
        onChange={(id) => setActiveTab(id as 'upcoming' | 'past' | 'cancelled')}
        variant="pill"
      />

      {/* Content */}
      <Card variant="default" padding="none" className="overflow-hidden">
        {isLoading ? (
          <div className="p-6 flex flex-col gap-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex items-center justify-between p-4 border-b border-teal-50 last:border-none">
                <div className="flex items-center gap-3">
                  <Skeleton variant="circular" width="44px" height="44px" />
                  <div className="flex flex-col gap-2">
                    <Skeleton variant="text" width="160px" />
                    <Skeleton variant="text" width="120px" />
                  </div>
                </div>
                <Skeleton variant="rectangular" width="90px" height="32px" className="rounded-lg" />
              </div>
            ))}
          </div>
        ) : isError ? (
          <div className="p-12 text-center flex flex-col items-center gap-3">
            <span className="material-symbols-outlined text-3xl text-error">error</span>
            <span className="font-bold text-on-surface">Failed to load appointments</span>
            <Button variant="secondary" size="sm" onClick={() => refetch()}>
              Retry
            </Button>
          </div>
        ) : displayedList.length === 0 ? (
          <div className="p-12">
            <EmptyState
              icon="calendar_month"
              title={`No ${activeTab} appointments`}
              description={
                activeTab === 'upcoming'
                  ? 'You have no upcoming consultations scheduled. Book a specialist slot online with zero booking fees.'
                  : `You have no ${activeTab} consultations on record.`
              }
              action={
                activeTab === 'upcoming' ? (
                  <Link to="/doctors">
                    <Button variant="primary" size="md">
                      Find a Doctor
                    </Button>
                  </Link>
                ) : undefined
              }
            />
          </div>
        ) : (
          <div className="divide-y divide-teal-100/60">
            {displayedList.map((apt) => {
              const doc =
                typeof apt.doctorId === 'object'
                  ? (apt.doctorId as AppointmentDoctorInfo)
                  : { name: 'Dr. Medical Consultant', specialty: 'General Consultation', clinicRoom: 'Room 101' };

              const isUpcoming = apt.status === 'booked' || apt.status === 'checked_in';

              return (
                <div
                  key={apt._id}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                >
                  {/* Left: Token, Doctor, Date & Time */}
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-teal-50 border border-teal-200/80 flex flex-col items-center justify-center shrink-0 text-primary shadow-xs">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-secondary">Token</span>
                      <span className="font-headline text-lg font-black leading-none mt-0.5">
                        #{String(apt.tokenNumber).padStart(2, '0')}
                      </span>
                    </div>

                    <div className="flex flex-col">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-headline text-base font-bold text-on-surface">
                          {doc.name}
                        </span>
                        {getStatusBadge(apt.status)}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-on-surface-variant mt-1">
                        <span className="font-semibold text-secondary">{doc.specialty}</span>
                        <span>•</span>
                        <span className="font-medium text-on-surface">
                          {formatKolkataDate(apt.start, {
                            weekday: 'short',
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </span>
                        <span>•</span>
                        <span className="font-medium">{formatKolkataTime(apt.start)} Slot</span>
                        <span>•</span>
                        <span>{doc.clinicRoom || 'Room 101'}</span>
                      </div>

                      {apt.reason && (
                        <p className="text-xs text-on-surface-variant mt-1.5 italic bg-surface-container-low px-2.5 py-1 rounded-md border border-teal-100/60 max-w-lg">
                          &ldquo;{apt.reason}&rdquo;
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Right: Actions */}
                  <div className="flex flex-wrap items-center gap-2 sm:self-center shrink-0">
                    <Link to={`/appointments/${apt._id}/confirmed`}>
                      <Button variant="outline" size="sm" className="gap-1.5 text-xs">
                        <span className="material-symbols-outlined text-base">badge</span>
                        <span>View Pass</span>
                      </Button>
                    </Link>

                    {isUpcoming && apt.status === 'booked' && (
                      <>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setReschedulingAppointment(apt);
                            setRescheduleSlot(null);
                            setRescheduleError(null);
                          }}
                          className="gap-1 text-xs"
                        >
                          <span className="material-symbols-outlined text-base">update</span>
                          <span>Reschedule</span>
                        </Button>

                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => {
                            setCancellingAppointment(apt);
                            setCancelReason('');
                            setCancelError(null);
                          }}
                          className="gap-1 text-xs"
                        >
                          <span className="material-symbols-outlined text-base">close</span>
                          <span>Cancel</span>
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Cancel Confirmation Modal */}
      <Modal
        isOpen={Boolean(cancellingAppointment)}
        onClose={() => setCancellingAppointment(null)}
        title="Cancel Appointment"
        size="md"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setCancellingAppointment(null)}
              disabled={cancelMutation.isPending}
            >
              Keep appointment
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={() => {
                if (cancellingAppointment) {
                  cancelMutation.mutate({
                    id: cancellingAppointment._id,
                    reason: cancelReason,
                  });
                }
              }}
              disabled={cancelMutation.isPending}
            >
              {cancelMutation.isPending ? 'Cancelling...' : 'Confirm cancellation'}
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-3 text-xs text-on-surface">
          <p>
            Are you sure you want to cancel your consultation with{' '}
            <strong>
              {typeof cancellingAppointment?.doctorId === 'object'
                ? (cancellingAppointment.doctorId as AppointmentDoctorInfo).name
                : 'your doctor'}
            </strong>{' '}
            scheduled for{' '}
            <strong>
              {cancellingAppointment &&
                formatKolkataDate(cancellingAppointment.start, {
                  weekday: 'short',
                  month: 'short',
                  day: 'numeric',
                })}
            </strong>?
          </p>
          <p className="text-on-surface-variant">
            Your sequential OPD token #{cancellingAppointment?.tokenNumber} will be released. Patients can cancel up to 2 hours before the scheduled time.
          </p>

          <div className="flex flex-col gap-1 mt-1">
            <label htmlFor="modal-cancel-reason" className="font-bold text-on-surface-variant">
              Reason for cancellation (optional)
            </label>
            <textarea
              id="modal-cancel-reason"
              rows={2}
              maxLength={200}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="e.g. Schedule conflict, feeling better..."
              className="w-full p-2.5 rounded-xl border border-teal-200/80 bg-surface-container-low text-xs focus:ring-2 focus:ring-secondary outline-none"
            />
          </div>

          {cancelError && (
            <div className="p-3 rounded-xl bg-error-container/30 border border-error/30 text-error font-semibold text-xs">
              {cancelError}
            </div>
          )}
        </div>
      </Modal>

      {/* Reschedule Modal (Reusing slot picker) */}
      <Modal
        isOpen={Boolean(reschedulingAppointment)}
        onClose={() => setReschedulingAppointment(null)}
        title="Reschedule Appointment"
        size="lg"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setReschedulingAppointment(null)}
              disabled={rescheduleMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                if (reschedulingAppointment && rescheduleSlot) {
                  rescheduleMutation.mutate({
                    id: reschedulingAppointment._id,
                    start: rescheduleSlot.start,
                  });
                }
              }}
              disabled={rescheduleMutation.isPending || !rescheduleSlot}
            >
              {rescheduleMutation.isPending ? 'Rescheduling...' : 'Confirm Reschedule'}
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-4 text-xs text-on-surface">
          <p className="text-on-surface-variant">
            Select a new date and available time slot. Rescheduling will assign a new sequential daily token for the selected day.
          </p>

          {/* Date Picker Input */}
          <div className="flex items-center justify-between p-3 rounded-xl bg-surface-container-low border border-teal-100">
            <label htmlFor="reschedule-date" className="font-bold text-on-surface">
              Choose Date:
            </label>
            <input
              id="reschedule-date"
              type="date"
              min={todayKolkata}
              value={rescheduleDate}
              onChange={(e) => {
                setRescheduleDate(e.target.value);
                setRescheduleSlot(null);
                setRescheduleError(null);
              }}
              className="px-3 py-1.5 rounded-lg border border-teal-200 bg-white font-semibold text-xs text-primary outline-none"
            />
          </div>

          {/* Slots Viewport */}
          <div className="flex flex-col gap-2">
            <span className="font-bold text-on-surface">Available Slots for {rescheduleDate}</span>

            {isRescheduleSlotsLoading ? (
              <div className="grid grid-cols-3 gap-2 py-4">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} variant="rectangular" height="36px" className="rounded-xl" />
                ))}
              </div>
            ) : slots.length === 0 ? (
              <div className="p-4 rounded-xl bg-teal-50/40 text-center text-on-surface-variant">
                No available slots on this date. Please choose another date.
              </div>
            ) : (
              <div className="flex flex-col gap-3 max-h-60 overflow-y-auto pr-1">
                {morningSlots.length > 0 && (
                  <div>
                    <span className="text-[11px] font-bold text-on-surface-variant">Morning</span>
                    <div className="grid grid-cols-4 gap-2 mt-1">
                      {morningSlots.map((s) => {
                        const isChosen = rescheduleSlot?.start === s.start;
                        return (
                          <button
                            key={s.start}
                            type="button"
                            onClick={() => setRescheduleSlot(s)}
                            className={`py-1.5 rounded-lg text-xs font-bold transition-colors ${
                              isChosen
                                ? 'bg-secondary text-white'
                                : 'bg-white border border-teal-200 text-on-surface hover:bg-teal-50'
                            }`}
                          >
                            {formatKolkataTime(s.start)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {afternoonSlots.length > 0 && (
                  <div>
                    <span className="text-[11px] font-bold text-on-surface-variant">Afternoon</span>
                    <div className="grid grid-cols-4 gap-2 mt-1">
                      {afternoonSlots.map((s) => {
                        const isChosen = rescheduleSlot?.start === s.start;
                        return (
                          <button
                            key={s.start}
                            type="button"
                            onClick={() => setRescheduleSlot(s)}
                            className={`py-1.5 rounded-lg text-xs font-bold transition-colors ${
                              isChosen
                                ? 'bg-secondary text-white'
                                : 'bg-white border border-teal-200 text-on-surface hover:bg-teal-50'
                            }`}
                          >
                            {formatKolkataTime(s.start)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {eveningSlots.length > 0 && (
                  <div>
                    <span className="text-[11px] font-bold text-on-surface-variant">Evening</span>
                    <div className="grid grid-cols-4 gap-2 mt-1">
                      {eveningSlots.map((s) => {
                        const isChosen = rescheduleSlot?.start === s.start;
                        return (
                          <button
                            key={s.start}
                            type="button"
                            onClick={() => setRescheduleSlot(s)}
                            className={`py-1.5 rounded-lg text-xs font-bold transition-colors ${
                              isChosen
                                ? 'bg-secondary text-white'
                                : 'bg-white border border-teal-200 text-on-surface hover:bg-teal-50'
                            }`}
                          >
                            {formatKolkataTime(s.start)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {rescheduleError && (
            <div className="p-3 rounded-xl bg-error-container/30 border border-error/30 text-error font-semibold text-xs">
              {rescheduleError}
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
