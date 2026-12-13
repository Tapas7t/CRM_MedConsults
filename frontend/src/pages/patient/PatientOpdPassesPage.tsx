import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { useDocumentMeta } from '../../lib/seo';
import { formatKolkataDate, formatKolkataTime, downloadCalendarIcs } from '../../lib/date';
import { formatAppointmentStatus } from '../../lib/labels';
import { QueuePass } from '../../components/QueuePass';
import { Button } from '../../components/ui/Button';
import { Skeleton } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import { StatusChip, getAppointmentStatusVariant } from '../../components/ui/StatusChip';
import { Icon } from '../../components/ui/Icon';
import type { Appointment, ApiSuccessResponse, AppointmentDoctorInfo } from '../../types';

export function PatientOpdPassesPage() {
  useDocumentMeta(
    'Digital OPD Passes',
    'View, download, and print your confirmed sequential OPD queue tokens for in-clinic check-in.'
  );

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['appointments', 'patient-passes'],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<{ appointments: Appointment[] }>>(
        '/appointments?limit=50'
      );
      return res.data.data;
    },
  });

  const appointments = data?.appointments || [];
  const upcomingPasses = appointments.filter(
    (apt) =>
      apt.status === 'booked' ||
      apt.status === 'checked_in' ||
      apt.status === 'in_consultation'
  );

  const handleDownloadIcs = (apt: Appointment, doc: AppointmentDoctorInfo) => {
    downloadCalendarIcs(
      {
        title: `OPD Consultation with ${doc.name} (Token #${apt.tokenNumber})`,
        description: `MedConsults Clinic Consultation\nDoctor: ${doc.name} (${doc.specialty || 'General'})\nClinic Room: ${doc.clinicRoom || 'Room 101'}\nToken: #${apt.tokenNumber}\nAppointment Code: ${apt.appointmentCode}\nPay at clinic: Zero advance fees.`,
        location: 'MedConsults Clinic, 14 Turner Road, Bandra West, Mumbai 400050',
        startTime: new Date(apt.start),
        endTime: new Date(apt.end),
        uid: apt.appointmentCode,
      },
      `opd-pass-${apt.appointmentCode}.ics`
    );
  };

  return (
    <div className="flex flex-col gap-6 max-w-5xl mx-auto w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-2xl sm:text-3xl font-bold text-on-surface tracking-tight">
            Digital OPD Queue Passes
          </h1>
          <p className="text-xs sm:text-sm text-on-surface-variant mt-1">
            Access your sequential daily tokens for direct check-in at the clinic reception.
          </p>
        </div>

        <Link to="/doctors">
          <Button variant="primary" size="md" className="gap-2 self-start sm:self-auto" leftIcon={<Icon name="add" size="sm" />}>
            <span>Book new appointment</span>
          </Button>
        </Link>
      </div>

      {/* Main Content */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[1, 2].map((i) => (
            <div key={i} className="p-6 bg-white rounded-2xl border border-teal-100 flex flex-col gap-4">
              <Skeleton variant="rectangular" height="200px" className="rounded-xl" />
              <div className="flex justify-between items-center pt-2">
                <Skeleton variant="rectangular" width="120px" height="36px" className="rounded-xl" />
                <Skeleton variant="rectangular" width="100px" height="36px" className="rounded-xl" />
              </div>
            </div>
          ))}
        </div>
      ) : isError ? (
        <div className="p-12 text-center flex flex-col items-center gap-3 bg-white rounded-2xl border border-teal-100">
          <Icon name="error" size="xl" className="text-error" />
          <span className="font-bold text-on-surface">Unable to load OPD passes</span>
          <Button variant="secondary" size="sm" onClick={() => refetch()}>
            Retry
          </Button>
        </div>
      ) : upcomingPasses.length === 0 ? (
        <div className="p-12 bg-white rounded-2xl border border-teal-100">
          <EmptyState
            icon="confirmation_number"
            title="No active OPD queue passes"
            description="You have no upcoming consultations scheduled. Book a slot with a specialist to receive a confirmed queue pass."
            action={
              <Link to="/doctors">
                <Button variant="primary" size="md">
                  Find a Doctor
                </Button>
              </Link>
            }
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {upcomingPasses.map((apt) => {
            const doc = (
              typeof apt.doctorId === 'object'
                ? apt.doctorId
                : {
                    name: 'Dr. Medical Consultant',
                    specialty: 'Specialist Consultation',
                    clinicRoom: 'Room 101',
                  }
            ) as AppointmentDoctorInfo;

            const formattedDateTime = `${formatKolkataDate(apt.start, {
              weekday: 'short',
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            })} at ${formatKolkataTime(apt.start)}`;

            const liveWaitText = apt.queuePosition
              ? apt.status === 'in_consultation'
                ? 'Being seen now'
                : `${apt.queuePosition.patientsAhead} ahead · ~${apt.queuePosition.estimatedWaitMinutes} min wait`
              : 'Estimated wait is shown on the day';

            return (
              <div
                key={apt._id}
                className="bg-white rounded-3xl border border-teal-200/80 p-5 shadow-xs flex flex-col justify-between gap-5 transition-shadow hover:shadow-md"
              >
                <div>
                  <QueuePass
                    variant="live"
                    token={apt.tokenNumber}
                    appointmentCode={apt.appointmentCode}
                    doctorName={doc.name}
                    specialty={doc.specialty}
                    clinicRoom={doc.clinicRoom}
                    dateTime={formattedDateTime}
                    estimatedWait={liveWaitText}
                    status={formatAppointmentStatus(apt.status)}
                    showPayAtClinicBadge={true}
                  />

                  <div className="mt-3 px-3 py-2 bg-surface-container-low rounded-xl border border-teal-100/70 flex flex-wrap items-center justify-between gap-2 text-xs text-on-surface-variant">
                    <div className="flex items-center gap-2">
                      <StatusChip
                        label={formatAppointmentStatus(apt.status)}
                        variant={getAppointmentStatusVariant(apt.status)}
                        size="sm"
                        pulse={apt.status === 'checked_in' || apt.status === 'in_consultation'}
                      />
                      {apt.queuePosition && (
                        <span className="font-medium text-on-surface">
                          {apt.status === 'in_consultation'
                            ? 'In consultation'
                            : `${apt.queuePosition.patientsAhead} patient${apt.queuePosition.patientsAhead === 1 ? '' : 's'} ahead (~${apt.queuePosition.estimatedWaitMinutes} min)`}
                        </span>
                      )}
                    </div>
                    <span>Fee: ₹{(apt.fee ?? 0).toLocaleString('en-IN')} (Pay at clinic)</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-teal-50">
                  <Link to={`/appointments/${apt._id}/confirmed`}>
                    <Button variant="outline" size="sm" className="gap-1.5 text-xs font-semibold" leftIcon={<Icon name="visibility" size="sm" />}>
                      <span>Full Pass Details</span>
                    </Button>
                  </Link>

                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDownloadIcs(apt, doc)}
                      className="gap-1 text-xs text-primary"
                      title="Download .ics file"
                      leftIcon={<Icon name="calendar_add_on" size="sm" />}
                    >
                      <span>Add to calendar</span>
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
