import { useParams, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, getApiError } from '../../lib/api';
import { useDocumentMeta } from '../../lib/seo';
import { formatKolkataDate, formatKolkataTime, downloadCalendarIcs } from '../../lib/date';
import { QueuePass } from '../../components/QueuePass';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Modal } from '../../components/ui/Modal';
import { Skeleton } from '../../components/ui/Skeleton';
import type { Appointment, ApiSuccessResponse, AppointmentDoctorInfo } from '../../types';

export function BookingConfirmedPage() {
  useDocumentMeta(
    'Booking Confirmed',
    'Your OPD appointment is confirmed. Save your sequential digital queue pass for fast-track reception check-in.'
  );

  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();

  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelError, setCancelError] = useState<string | null>(null);

  // Fetch appointment with ownership enforcement: foreign user or 404 returns 404
  const { data: appointment, isLoading, isError } = useQuery({
    queryKey: ['appointment', id],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<Appointment>>(`/appointments/${id}`);
      return res.data.data;
    },
    enabled: Boolean(id),
    retry: false,
  });

  // Cancel mutation
  const cancelMutation = useMutation({
    mutationFn: async () => {
      await api.post(`/appointments/${id}/cancel`, {
        reason: cancelReason.trim() || undefined,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['appointment', id] });
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      setCancelModalOpen(false);
    },
    onError: (err: unknown) => {
      const apiErr = getApiError(err);
      setCancelError(apiErr.message || 'Unable to cancel appointment at this time.');
    },
  });

  // Friendly 404 if appointment does not exist or caller is unauthorized
  if (isError) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center text-on-surface">
        <Card variant="elevated" padding="lg" className="flex flex-col items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-teal-50 text-secondary flex items-center justify-center">
            <span className="material-symbols-outlined text-3xl">confirmation_number</span>
          </div>
          <h1 className="font-headline text-2xl sm:text-3xl font-bold text-on-surface">
            Appointment Not Found
          </h1>
          <p className="text-xs sm:text-sm text-on-surface-variant max-w-md leading-relaxed">
            The consultation record could not be retrieved, or you do not have permission to access this digital OPD pass.
          </p>
          <Link to="/patient/appointments" className="mt-2">
            <Button variant="primary" size="md">
              View My Appointments
            </Button>
          </Link>
        </Card>
      </div>
    );
  }

  if (isLoading || !appointment) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12 flex flex-col gap-6">
        <Card variant="elevated" padding="lg" className="flex flex-col items-center gap-4 text-center">
          <Skeleton variant="circular" width="64px" height="64px" />
          <Skeleton variant="text" width="60%" height="28px" />
          <Skeleton variant="text" width="40%" />
          <Skeleton variant="rectangular" width="100%" height="240px" className="rounded-2xl mt-4" />
        </Card>
      </div>
    );
  }

  const doctor = (typeof appointment.doctorId === 'object'
    ? appointment.doctorId
    : { name: 'Dr. Medical Consultant', specialty: 'General Consultation', clinicRoom: 'Room 101' }) as AppointmentDoctorInfo;

  const dateTimeFormatted = `${formatKolkataDate(appointment.start, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })} at ${formatKolkataTime(appointment.start)}`;

  // Handler for Add to Calendar (.ics download)
  const handleAddToCalendar = () => {
    downloadCalendarIcs(
      {
        title: `Appointment with ${doctor.name} (Token #${appointment.tokenNumber})`,
        description: `In-clinic doctor consultation at MedConsults Clinic.\nDoctor: ${doctor.name}\nSpecialty: ${doctor.specialty || 'General'}\nToken Number: #${appointment.tokenNumber}\nAppointment Code: ${appointment.appointmentCode}\nPayment: Pay at clinic (No advance payment).`,
        location: 'MedConsults Clinic, 14 Turner Road, Bandra West, Mumbai 400050',
        startTime: new Date(appointment.start),
        endTime: new Date(appointment.end),
        uid: appointment.appointmentCode,
      },
      `medconsults-${appointment.appointmentCode}.ics`
    );
  };

  // Handler for Print Pass
  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="w-full bg-surface-container-low min-h-[calc(100vh-80px)] py-8 sm:py-12 text-on-surface">
      {/* Print Stylesheet strictly scoping printed view to the QueuePass card */}
      <style>{`
        @media print {
          body * {
            visibility: hidden;
          }
          #printable-pass-container, #printable-pass-container * {
            visibility: visible;
          }
          #printable-pass-container {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            margin: 0;
            padding: 20px;
          }
          .no-print {
            display: none !important;
          }
        }
      `}</style>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-6">
        {/* Success Banner */}
        <div className="flex flex-col items-center text-center gap-2 no-print">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shadow-xs">
            <span className="material-symbols-outlined text-3xl">check_circle</span>
          </div>
          <h1 className="font-headline text-2xl sm:text-3xl font-bold text-on-surface tracking-tight">
            Consultation Confirmed
          </h1>
          <p className="text-xs sm:text-sm text-on-surface-variant max-w-md">
            Your appointment has been locked with {doctor.name.startsWith('Dr.') ? doctor.name : `Dr. ${doctor.name}`}. A confirmation email was sent to your registered address.
          </p>
        </div>

        {/* Central OPD Queue Pass Card (Printable) */}
        <div id="printable-pass-container" className="flex flex-col gap-4">
          <QueuePass
            variant="live"
            token={appointment.tokenNumber}
            appointmentCode={appointment.appointmentCode}
            doctorName={doctor.name}
            specialty={doctor.specialty}
            clinicRoom={doctor.clinicRoom}
            dateTime={dateTimeFormatted}
            estimatedWait="Estimated wait is shown on the day"
            status={appointment.status === 'booked' ? 'Confirmed' : appointment.status}
            showPayAtClinicBadge={true}
            className="shadow-md border-teal-200/80"
          />

          <div className="p-4 rounded-2xl bg-white border border-teal-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-on-surface-variant">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-base text-secondary">info</span>
              <span>Estimated wait is shown on the day</span>
            </div>
            <span className="font-bold text-primary bg-teal-50 px-2.5 py-1 rounded-lg">
              Fee: ₹{(appointment.fee ?? 0).toLocaleString('en-IN')} (Pay at reception)
            </span>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2 no-print">
          <div className="flex flex-wrap items-center gap-2.5">
            <Button variant="primary" size="md" onClick={handleAddToCalendar} className="gap-2">
              <span className="material-symbols-outlined text-lg">calendar_add_on</span>
              <span>Add to calendar</span>
            </Button>
            <Button variant="outline" size="md" onClick={handlePrint} className="gap-2">
              <span className="material-symbols-outlined text-lg">print</span>
              <span>Print pass</span>
            </Button>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-3 pt-2 sm:pt-0">
            <Link
              to="/patient/appointments"
              className="text-xs font-bold text-secondary hover:text-primary transition-colors"
            >
              View my appointments
            </Link>

            {appointment.status === 'booked' && (
              <button
                type="button"
                onClick={() => setCancelModalOpen(true)}
                className="text-xs font-semibold text-error hover:underline transition-colors ml-2"
              >
                Cancel booking
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Cancel Confirmation Modal */}
      <Modal
        isOpen={cancelModalOpen}
        onClose={() => setCancelModalOpen(false)}
        title="Cancel Appointment"
        size="md"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setCancelModalOpen(false)}
              disabled={cancelMutation.isPending}
            >
              Keep appointment
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={() => cancelMutation.mutate()}
              disabled={cancelMutation.isPending}
            >
              {cancelMutation.isPending ? 'Cancelling...' : 'Confirm cancellation'}
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-3 text-xs text-on-surface">
          <p>
            Are you sure you want to cancel this appointment for{' '}
            <strong className="text-primary">{dateTimeFormatted}</strong>? Your sequential token #{appointment.tokenNumber} will be released.
          </p>

          <div className="flex flex-col gap-1 mt-1">
            <label htmlFor="cancel-reason" className="font-bold text-on-surface-variant">
              Reason for cancellation (optional)
            </label>
            <textarea
              id="cancel-reason"
              rows={2}
              maxLength={200}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="e.g. Schedule change, resolved symptom..."
              className="w-full p-2.5 rounded-xl border border-teal-200/80 bg-surface-container-low text-xs focus:ring-2 focus:ring-secondary outline-none"
            />
          </div>

          {cancelError && (
            <div className="p-2.5 rounded-lg bg-error-container/40 text-error text-xs font-semibold">
              {cancelError}
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
