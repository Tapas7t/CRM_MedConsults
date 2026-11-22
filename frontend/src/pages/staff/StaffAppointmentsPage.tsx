import React, { useState, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, getApiError } from '../../lib/api';
import { useDocumentMeta } from '../../lib/seo';
import {
  getTodayKolkataString,
  formatKolkataDate,
  formatKolkataTime,
} from '../../lib/date';
import { PageHeader } from '../../components/ui/PageHeader';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { FormField } from '../../components/ui/FormField';
import { Skeleton } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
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
  const todayKolkata = getTodayKolkataString();

  // Navigation & Filter states
  const [selectedDate, setSelectedDate] = useState<string>(todayKolkata);
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>('');
  const [selectedStatus, setSelectedStatus] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Modals state
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [selectedPassAppointment, setSelectedPassAppointment] = useState<Appointment | null>(null);

  // Check In By Code state
  const [codeScanInput, setCodeScanInput] = useState('');
  const [codeScanResult, setCodeScanResult] = useState<any | null>(null);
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

  // 1. Fetch Doctors for filters
  const { data: doctors = [] } = useQuery({
    queryKey: ['doctors', 'approved'],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<{ doctors: DoctorPublic[] }>>('/doctors');
      return res.data.data.doctors || [];
    },
  });

  // 2. Fetch Appointments for the selected day
  const {
    data: appointments = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['appointments', selectedDate, selectedDoctorId, selectedStatus],
    queryFn: async () => {
      const params: Record<string, any> = { date: selectedDate, limit: 100 };
      if (selectedDoctorId) params.doctorId = selectedDoctorId;
      if (selectedStatus) params.status = selectedStatus;
      const res = await api.get<ApiSuccessResponse<{ appointments: Appointment[] }>>(
        '/appointments',
        { params }
      );
      return res.data.data.appointments || [];
    },
  });

  // 3. Fetch Slots for Reschedule Modal
  const rescheduleDoctorId =
    typeof appointmentToReschedule?.doctorId === 'object'
      ? (appointmentToReschedule.doctorId as any)?._id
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

  // Day Navigation helpers
  const handlePrevDay = () => {
    const d = new Date(selectedDate);
    d.setDate(d.getDate() - 1);
    setSelectedDate(getTodayKolkataString(d));
  };

  const handleNextDay = () => {
    const d = new Date(selectedDate);
    d.setDate(d.getDate() + 1);
    setSelectedDate(getTodayKolkataString(d));
  };

  const handleToday = () => {
    setSelectedDate(todayKolkata);
  };

  // 4. Check In By Code - Scanner Lookup & Confirmation
  const handleLookupCode = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const raw = codeScanInput.trim();
    if (!raw) return;

    setCodeScanError(null);
    setCodeScanSuccess(null);
    setCodeScanResult(null);
    setCodeScanLoading(true);

    try {
      const res = await api.get<ApiSuccessResponse<any>>(`/appointments/by-code/${raw}`);
      setCodeScanResult(res.data.data);
    } catch (err: any) {
      const apiErr = getApiError(err);
      setCodeScanError(apiErr.message);
    } finally {
      setCodeScanLoading(false);
    }
  };

  // Confirm Check In by Code
  const handleConfirmCheckInByCode = async () => {
    if (!codeScanResult) return;
    setCodeScanLoading(true);
    setCodeScanError(null);

    try {
      await api.post('/appointments/check-in-by-code', {
        code: codeScanResult.appointmentCode,
      });
      setCodeScanSuccess(`Patient checked in successfully! Token #${String(codeScanResult.tokenNumber).padStart(2, '0')}`);
      setCodeScanResult(null);
      setCodeScanInput('');
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      queryClient.invalidateQueries({ queryKey: ['appointments-today'] });
      queryClient.invalidateQueries({ queryKey: ['appointments-summary'] });
    } catch (err: any) {
      const apiErr = getApiError(err);
      setCodeScanError(apiErr.message);
    } finally {
      setCodeScanLoading(false);
    }
  };

  // 5. Actions: Check-in, No-show, Cancel, Reschedule mutations
  const checkInMutation = useMutation({
    mutationFn: async (id: string) => {
      setActionError(null);
      await api.post(`/appointments/${id}/check-in`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      queryClient.invalidateQueries({ queryKey: ['appointments-today'] });
      queryClient.invalidateQueries({ queryKey: ['appointments-summary'] });
    },
    onError: (err: any) => {
      const apiErr = getApiError(err);
      setActionError(apiErr.message);
    },
  });

  const noShowMutation = useMutation({
    mutationFn: async (id: string) => {
      setActionError(null);
      await api.post(`/appointments/${id}/no-show`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
    },
    onError: (err: any) => {
      const apiErr = getApiError(err);
      setActionError(apiErr.message);
    },
  });

  const cancelMutation = useMutation({
    mutationFn: async () => {
      setCancelError(null);
      if (!appointmentToCancel) return;
      if (!cancelReason.trim()) throw new Error('Cancellation reason is required.');
      await api.post(`/appointments/${appointmentToCancel._id}/cancel`, {
        reason: cancelReason.trim(),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      setCancelModalOpen(false);
      setAppointmentToCancel(null);
    },
    onError: (err: any) => {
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
      setRescheduleModalOpen(false);
      setAppointmentToReschedule(null);
      setRescheduleSlot(null);
    },
    onError: (err: any) => {
      const apiErr = getApiError(err);
      setRescheduleError(apiErr.message);
    },
  });

  // Filter appointments locally by search query if provided
  const filteredAppointments = appointments.filter((appt) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    const patientName = (appt.patientId as any)?.name?.toLowerCase() || '';
    const phone = (appt.patientId as any)?.phone?.toLowerCase() || '';
    const code = appt.appointmentCode?.toLowerCase() || '';
    const token = String(appt.tokenNumber);
    return patientName.includes(q) || phone.includes(q) || code.includes(q) || token === q;
  });

  return (
    <div className="flex flex-col gap-6 pb-12">
      <PageHeader
        title="Clinic Schedule"
        subtitle="Daily consultation calendar, barcode check-in station, and doctor queue management."
        actions={
          <div className="flex items-center gap-3">
            <Button
              variant="primary"
              onClick={() => setWalkInOpen(true)}
              leftIcon={<span className="material-symbols-outlined text-[16px]">add_box</span>}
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
          <button onClick={() => setActionError(null)} className="font-bold hover:underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Check In By Code Station */}
      <Card padding="md" className="bg-white/90 backdrop-blur-sm border border-teal-100/80 rounded-2xl shadow-sm">
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="font-headline text-xs font-bold text-[#0D3B3E] uppercase tracking-wider flex items-center gap-1.5">
              <span className="material-symbols-outlined text-base text-[#3FA396]">qr_code_scanner</span>
              <span>Fast-Track Check-In Station</span>
            </span>
            <span className="text-[11px] text-[#4A6062]">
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
                leftIcon={<span className="material-symbols-outlined text-[18px] text-[#3FA396]">barcode</span>}
                className="font-mono text-xs uppercase"
              />
            </div>
            <Button
              type="submit"
              variant="outline"
              isLoading={codeScanLoading}
              disabled={!codeScanInput.trim()}
              leftIcon={<span className="material-symbols-outlined text-[16px] text-[#3FA396]">search</span>}
            >
              Verify Code
            </Button>
          </form>

          {codeScanError && (
            <p className="text-xs text-error bg-error-container/20 p-2.5 rounded-lg flex items-center gap-2">
              <span className="material-symbols-outlined text-sm">warning</span>
              <span>{codeScanError}</span>
            </p>
          )}

          {codeScanSuccess && (
            <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 p-2.5 rounded-lg flex items-center gap-2">
              <span className="material-symbols-outlined text-sm">check_circle</span>
              <span>{codeScanSuccess}</span>
            </p>
          )}

          {/* Verification Confirmation Box */}
          {codeScanResult && (
            <div className="p-4 rounded-xl bg-teal-50/80 border border-teal-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs text-[#4A6062]">Appointment Verified:</p>
                <p className="font-bold text-sm text-[#0F292B] mt-0.5">
                  {codeScanResult.patient?.name} ({codeScanResult.patient?.phone})
                </p>
                <p className="text-xs text-[#0D3B3E] mt-0.5">
                  {codeScanResult.doctor?.name} • Token #{String(codeScanResult.tokenNumber).padStart(2, '0')} • Status: {codeScanResult.status}
                </p>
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
        {/* Day Navigation */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center p-1 bg-teal-50/70 border border-teal-100/80 rounded-full">
            <button
              type="button"
              onClick={handlePrevDay}
              aria-label="Previous day"
              className="p-1 rounded-full text-[#4A6062] hover:text-[#0D3B3E] hover:bg-white transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-base text-[#3FA396]">chevron_left</span>
            </button>
            <button
              type="button"
              onClick={handleToday}
              className={`px-3 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                selectedDate === todayKolkata
                  ? 'bg-[#0D3B3E] text-white shadow-xs font-bold'
                  : 'text-[#4A6062] hover:text-[#0D3B3E] hover:bg-white'
              }`}
            >
              Today
            </button>
            <button
              type="button"
              onClick={handleNextDay}
              aria-label="Next day"
              className="p-1 rounded-full text-[#4A6062] hover:text-[#0D3B3E] hover:bg-white transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-base text-[#3FA396]">chevron_right</span>
            </button>
          </div>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="text-xs font-bold text-[#0F292B] bg-teal-50/60 border border-teal-100 rounded-full px-3.5 py-1.5 focus:outline-none cursor-pointer"
          />
        </div>

        {/* Doctor, Status, and Search Filters */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="w-full sm:w-48">
            <Select
              value={selectedDoctorId}
              onChange={(e) => setSelectedDoctorId(e.target.value)}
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
              onChange={(e) => setSelectedStatus(e.target.value)}
              aria-label="Filter by status"
            >
              <option value="">All Statuses</option>
              <option value="booked">Booked</option>
              <option value="checked_in">Checked In</option>
              <option value="in_consultation">In Consultation</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
              <option value="no_show">No Show</option>
            </Select>
          </div>

          <div className="w-full sm:w-56">
            <Input
              placeholder="Search patient, code, token..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              leftIcon={<span className="material-symbols-outlined text-[16px] text-[#3FA396]">search</span>}
            />
          </div>
        </div>
      </div>

      {/* Appointments Roster Table / Mobile Cards */}
      <Card padding="none" className="overflow-hidden bg-white/90 backdrop-blur-sm border border-teal-100/80 rounded-2xl shadow-sm">
        {isLoading ? (
          <div className="p-6 flex flex-col gap-3">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} variant="rectangular" height="48px" className="rounded-xl" />
            ))}
          </div>
        ) : isError ? (
          <div className="p-8 text-center flex flex-col items-center gap-2">
            <span className="material-symbols-outlined text-error text-3xl">error</span>
            <p className="text-xs text-[#4A6062]">Unable to load appointments schedule.</p>
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              Retry
            </Button>
          </div>
        ) : filteredAppointments.length === 0 ? (
          <EmptyState
            icon="event_busy"
            title={`No appointments on ${formatKolkataDate(selectedDate)}`}
            description="There are no scheduled visits matching your criteria. Use 'Register Walk-in' to add a patient."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-teal-50/50 border-b border-teal-100 text-[#4A6062] uppercase tracking-wider font-semibold">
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
              <tbody className="divide-y divide-teal-50">
                {filteredAppointments.map((appt) => {
                  const patientObj = typeof appt.patientId === 'object' ? appt.patientId : null;
                  const doctorObj = typeof appt.doctorId === 'object' ? appt.doctorId : null;
                  const patientName = patientObj?.name || 'Patient';
                  const doctorName = (doctorObj as any)?.name || 'Doctor';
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
                      <td className="py-3 px-4 font-bold text-[#0D3B3E]">
                        #{String(appt.tokenNumber).padStart(2, '0')}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-[#0F292B]">{patientName}</div>
                        <div className="text-[11px] text-[#4A6062] font-mono">{appt.appointmentCode}</div>
                      </td>
                      <td className="py-3 px-4 text-[#4A6062]">
                        <div>{doctorName}</div>
                        <div className="text-[11px]">{room}</div>
                      </td>
                      <td className="py-3 px-4">
                        <Badge variant={appt.isWalkIn ? 'warning' : 'teal'} size="sm">
                          {appt.isWalkIn ? 'Walk-in' : 'Booked'}
                        </Badge>
                      </td>
                      <td className="py-3 px-4">
                        <Badge variant={statusVariants[appt.status] || 'neutral'} size="sm">
                          {appt.status.replace('_', ' ')}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5 justify-end">
                          {/* Booked: Check-in, Reschedule, Cancel */}
                          {appt.status === 'booked' && (
                            <>
                              <Button
                                variant="outline"
                                size="sm"
                                isLoading={checkInMutation.isPending && checkInMutation.variables === appt._id}
                                onClick={() => checkInMutation.mutate(appt._id)}
                              >
                                Check In
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setAppointmentToReschedule(appt);
                                  setRescheduleDate(todayKolkata);
                                  setRescheduleSlot(null);
                                  setRescheduleError(null);
                                  setRescheduleModalOpen(true);
                                }}
                              >
                                Reschedule
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-error hover:bg-error-container/20"
                                onClick={() => {
                                  setAppointmentToCancel(appt);
                                  setCancelReason('');
                                  setCancelError(null);
                                  setCancelModalOpen(true);
                                }}
                              >
                                Cancel
                              </Button>
                            </>
                          )}

                          {/* Checked In: No Show, Cancel */}
                          {appt.status === 'checked_in' && (
                            <>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => noShowMutation.mutate(appt._id)}
                                isLoading={noShowMutation.isPending && noShowMutation.variables === appt._id}
                              >
                                No-Show
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-error"
                                onClick={() => {
                                  setAppointmentToCancel(appt);
                                  setCancelReason('');
                                  setCancelError(null);
                                  setCancelModalOpen(true);
                                }}
                              >
                                Cancel
                              </Button>
                            </>
                          )}

                          {/* Pass view for all statuses */}
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setSelectedPassAppointment(appt)}
                            aria-label={`View queue pass for token #${appt.tokenNumber}`}
                          >
                            Pass
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Cancel Appointment Modal */}
      <Modal
        isOpen={cancelModalOpen}
        onClose={() => setCancelModalOpen(false)}
        title="Cancel Appointment"
        description="Provide a reason for patient cancellation record."
        size="sm"
      >
        <div className="flex flex-col gap-4 py-2">
          {cancelError && (
            <p className="text-xs text-error bg-error-container/20 p-2.5 rounded-lg">{cancelError}</p>
          )}

          <FormField label="Cancellation Reason" htmlFor="cancel-reason" required>
            <Input
              id="cancel-reason"
              placeholder="e.g. Patient requested cancellation, medical emergency"
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              required
            />
          </FormField>

          <div className="flex items-center justify-end gap-3 pt-2">
            <Button variant="ghost" onClick={() => setCancelModalOpen(false)}>
              Keep Booking
            </Button>
            <Button
              variant="danger"
              isLoading={cancelMutation.isPending}
              onClick={() => cancelMutation.mutate()}
              disabled={!cancelReason.trim()}
            >
              Confirm Cancel
            </Button>
          </div>
        </div>
      </Modal>

      {/* Reschedule Appointment Modal */}
      <Modal
        isOpen={rescheduleModalOpen}
        onClose={() => setRescheduleModalOpen(false)}
        title="Reschedule Appointment"
        description="Pick a new date and consultation slot for this patient."
        size="md"
      >
        <div className="flex flex-col gap-4 py-2">
          {rescheduleError && (
            <p className="text-xs text-error bg-error-container/20 p-2.5 rounded-lg">{rescheduleError}</p>
          )}

          <FormField label="New Date" htmlFor="reschedule-date" required>
            <Input
              id="reschedule-date"
              type="date"
              value={rescheduleDate}
              min={todayKolkata}
              onChange={(e) => {
                setRescheduleDate(e.target.value);
                setRescheduleSlot(null);
              }}
              required
            />
          </FormField>

          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold text-[#0F292B] uppercase tracking-wider">
              Available Slots
            </span>
            {isRescheduleSlotsLoading ? (
              <div className="flex gap-2">
                <Skeleton variant="rectangular" width="80px" height="32px" className="rounded-xl" />
                <Skeleton variant="rectangular" width="80px" height="32px" className="rounded-xl" />
              </div>
            ) : !rescheduleSlotsData || rescheduleSlotsData.slots.length === 0 ? (
              <p className="text-xs text-[#4A6062] italic py-2">No slots available on this date.</p>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-40 overflow-y-auto p-1">
                {rescheduleSlotsData.slots.map((s) => {
                  const isSelected = rescheduleSlot?.start === s.start;
                  return (
                    <button
                      key={s.start}
                      type="button"
                      onClick={() => setRescheduleSlot(s)}
                      className={`py-1.5 px-2 rounded-xl text-xs font-mono font-bold transition-all border ${
                        isSelected
                          ? 'bg-[#0D3B3E] text-white border-[#0D3B3E]'
                          : 'bg-white text-[#0F292B] border-teal-200 hover:bg-teal-50'
                      }`}
                    >
                      {formatKolkataTime(s.start)}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <Button variant="ghost" onClick={() => setRescheduleModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              isLoading={rescheduleMutation.isPending}
              disabled={!rescheduleSlot}
              onClick={() => rescheduleMutation.mutate()}
            >
              Confirm Reschedule
            </Button>
          </div>
        </div>
      </Modal>

      {/* Queue Pass Modal */}
      {selectedPassAppointment && (
        <Modal
          isOpen={Boolean(selectedPassAppointment)}
          onClose={() => setSelectedPassAppointment(null)}
          title="Digital OPD Queue Pass"
          description="Reception pass with appointment QR code."
          size="sm"
        >
          <div className="flex flex-col items-center gap-4 py-2">
            <QueuePass
              variant="live"
              token={selectedPassAppointment.tokenNumber}
              appointmentCode={selectedPassAppointment.appointmentCode}
              status={selectedPassAppointment.status}
            />
            <Button variant="outline" size="sm" onClick={() => window.print()}>
              Print Pass
            </Button>
          </div>
        </Modal>
      )}

      {/* WalkIn Modal */}
      <WalkInModal isOpen={walkInOpen} onClose={() => setWalkInOpen(false)} />
    </div>
  );
}
