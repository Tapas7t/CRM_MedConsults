import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api, getApiError } from '../../lib/api';
import { useAuth } from '../../auth/AuthContext';
import { useDocumentMeta } from '../../lib/seo';
import { formatKolkataDate, formatKolkataTime } from '../../lib/date';
import { QueuePass } from '../../components/QueuePass';
import { Avatar } from '../../components/ui/Avatar';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';
import type {
  Appointment,
  PatientRecord,
  ConsultationNote,
  ApiSuccessResponse,
  AppointmentDoctorInfo,
} from '../../types';

export function PatientOverviewPage() {
  useDocumentMeta('Patient Overview', 'Track upcoming clinical consultations and digital OPD queue passes.');

  const { user } = useAuth();
  const [resendSuccess, setResendSuccess] = useState(false);
  const [resendError, setResendError] = useState<string | null>(null);

  // Time-based greeting
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  // 1. Query Patient CRM record
  const { data: patientRecord, isLoading: isPatientLoading } = useQuery({
    queryKey: ['patient-me'],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<PatientRecord>>('/patients/me');
      return res.data.data;
    },
    enabled: Boolean(user),
  });

  // 2. Query Appointments
  const {
    data: appointmentsData,
    isLoading: isAppointmentsLoading,
    isError: isAppointmentsError,
    refetch: refetchAppointments,
  } = useQuery({
    queryKey: ['appointments', 'patient-overview'],
    queryFn: async () => {
      const res = await api.get<
        ApiSuccessResponse<{
          appointments: Appointment[];
        }>
      >('/appointments?limit=20');
      return res.data.data;
    },
    enabled: Boolean(user),
  });

  // 3. Query Shared Consultation Notes
  const { data: notesData } = useQuery({
    queryKey: ['notes', 'mine'],
    queryFn: async () => {
      const res = await api.get<
        ApiSuccessResponse<{
          notes: ConsultationNote[];
        }>
      >('/notes/mine?limit=5');
      return res.data.data;
    },
    enabled: Boolean(user),
  });

  // Resend email verification
  const resendMutation = useMutation({
    mutationFn: async () => {
      if (!user?.email) throw new Error('No user email');
      await api.post('/auth/resend-verification', { email: user.email });
    },
    onSuccess: () => {
      setResendSuccess(true);
      setResendError(null);
      setTimeout(() => setResendSuccess(false), 8000);
    },
    onError: (err: unknown) => {
      const apiErr = getApiError(err);
      setResendError(apiErr.message || 'Failed to resend verification email.');
    },
  });

  const appointments = appointmentsData?.appointments || [];
  const upcomingAppointments = appointments.filter(
    (a) => a.status === 'booked' || a.status === 'checked_in' || a.status === 'in_consultation'
  );
  const nextAppointment = upcomingAppointments[0];
  const notes = notesData?.notes || [];

  const isLoading = isAppointmentsLoading || isPatientLoading;

  if (isLoading) {
    return (
      <div className="flex flex-col gap-6 w-full">
        <Skeleton variant="text" width="40%" height="32px" />
        <Skeleton variant="text" width="60%" height="18px" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-4">
          <div className="lg:col-span-8 flex flex-col gap-6">
            <Skeleton variant="rectangular" height="260px" className="rounded-2xl" />
            <Skeleton variant="rectangular" height="200px" className="rounded-2xl" />
          </div>
          <div className="lg:col-span-4 flex flex-col gap-6">
            <Skeleton variant="rectangular" height="240px" className="rounded-2xl" />
            <Skeleton variant="rectangular" height="180px" className="rounded-2xl" />
          </div>
        </div>
      </div>
    );
  }

  if (isAppointmentsError) {
    return (
      <div className="p-12 text-center flex flex-col items-center gap-3">
        <span className="material-symbols-outlined text-3xl text-error">error</span>
        <h2 className="font-headline text-lg font-bold text-on-surface">
          Unable to load dashboard data
        </h2>
        <Button variant="secondary" size="sm" onClick={() => refetchAppointments()}>
          Retry
        </Button>
      </div>
    );
  }

  const nextDoctor =
    nextAppointment && typeof nextAppointment.doctorId === 'object'
      ? (nextAppointment.doctorId as AppointmentDoctorInfo)
      : { name: 'Dr. Medical Consultant', specialty: 'General Consultation', clinicRoom: 'Room 101' };

  return (
    <div className="flex flex-col gap-6 w-full">
      {/* Unverified Email Warning Banner */}
      {user && !user.emailVerified && (
        <div className="w-full bg-amber-50 border border-amber-200/90 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-start sm:items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-lg">mark_email_unread</span>
            </div>
            <div>
              <span className="font-bold text-xs sm:text-sm text-amber-950 block">
                Verify your email address
              </span>
              <span className="text-xs text-amber-800">
                A verification link was sent to{' '}
                <strong className="font-semibold">{user.email}</strong>. Please verify to enable appointment booking.
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => resendMutation.mutate()}
              disabled={resendMutation.isPending}
              className="!text-xs !py-1 text-amber-900 border-amber-300 hover:bg-amber-100/50"
            >
              {resendMutation.isPending ? 'Sending link...' : 'Resend link'}
            </Button>
            {resendSuccess && (
              <span className="text-xs font-bold text-emerald-800">
                Link resent. Check your inbox.
              </span>
            )}
            {resendError && (
              <span className="text-xs font-bold text-error">
                {resendError}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Greeting Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-headline text-2xl sm:text-3xl font-bold text-on-surface tracking-tight">
            {greeting}, {user?.name || 'Patient'}
          </h1>
          <p className="text-xs sm:text-sm text-on-surface-variant mt-1">
            Here is your consultation schedule and clinical records at MedConsults Clinic.
          </p>
        </div>

        <Link to="/doctors">
          <Button variant="primary" size="md" className="gap-2">
            <span className="material-symbols-outlined text-lg">add_circle</span>
            <span>Book appointment</span>
          </Button>
        </Link>
      </div>

      {/* Main 2-Column Split: 8 cols left, 4 cols right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column (8 Cols): Next Appointment or Empty State, Upcoming List, Recent Consultations */}
        <div className="lg:col-span-8 flex flex-col gap-6">
          {nextAppointment ? (
            /* Next Appointment Hero Card */
            <Card variant="elevated" padding="lg" className="flex flex-col gap-5 border-teal-100/90 shadow-sm relative overflow-hidden">
              <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-primary via-secondary to-inverse-primary" />

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1 border-b border-teal-100 pb-4">
                <div className="flex items-center gap-2.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                  <div>
                    <span className="font-headline text-sm sm:text-base font-bold text-on-surface block">
                      Next Confirmed Consultation
                    </span>
                    <span className="text-xs text-on-surface-variant">
                      Token #{String(nextAppointment.tokenNumber).padStart(2, '0')} • In-Clinic Visit
                    </span>
                  </div>
                </div>

                <Badge variant={nextAppointment.status === 'checked_in' ? 'teal' : 'primary'} size="sm">
                  {nextAppointment.status.replace('_', ' ').toUpperCase()}
                </Badge>
              </div>

              {/* Pass Visual Embed */}
              <QueuePass
                variant="live"
                token={nextAppointment.tokenNumber}
                appointmentCode={nextAppointment.appointmentCode}
                doctorName={nextDoctor.name}
                specialty={nextDoctor.specialty}
                clinicRoom={nextDoctor.clinicRoom}
                dateTime={`${formatKolkataDate(nextAppointment.start, {
                  weekday: 'short',
                  day: 'numeric',
                  month: 'short',
                })} at ${formatKolkataTime(nextAppointment.start)}`}
                estimatedWait="Estimated wait is shown on the day"
                status={nextAppointment.status === 'booked' ? 'Confirmed' : nextAppointment.status}
                showPayAtClinicBadge={true}
              />

              <div className="flex items-center justify-between pt-2">
                <Link
                  to={`/appointments/${nextAppointment._id}/confirmed`}
                  className="text-xs font-bold text-secondary hover:text-primary transition-colors inline-flex items-center gap-1"
                >
                  <span>Open scannable pass</span>
                  <span className="material-symbols-outlined text-sm">arrow_forward</span>
                </Link>

                <Link
                  to="/patient/appointments"
                  className="text-xs text-on-surface-variant hover:text-on-surface font-semibold transition-colors"
                >
                  Manage all appointments
                </Link>
              </div>
            </Card>
          ) : (
            /* Designed Empty State when 0 appointments exist */
            <Card variant="elevated" padding="lg" className="text-center py-12 flex flex-col items-center">
              <EmptyState
                icon="calendar_month"
                title="No upcoming consultations"
                description="Book an in-clinic appointment with one of our approved medical specialists to reserve your confirmed OPD token."
                action={
                  <Link to="/doctors">
                    <Button variant="primary" size="md" className="gap-2">
                      <span className="material-symbols-outlined text-lg">search</span>
                      <span>Find a doctor</span>
                    </Button>
                  </Link>
                }
              />
            </Card>
          )}

          {/* Upcoming Appointments List (if > 1) */}
          {upcomingAppointments.length > 1 && (
            <Card variant="default" padding="lg" className="flex flex-col gap-4">
              <div className="flex items-center justify-between pb-2 border-b border-teal-100">
                <h2 className="font-headline text-base font-bold text-on-surface">
                  Other Upcoming Appointments
                </h2>
                <Link
                  to="/patient/appointments"
                  className="text-xs font-bold text-secondary hover:underline"
                >
                  View all ({upcomingAppointments.length})
                </Link>
              </div>

              <div className="divide-y divide-teal-50">
                {upcomingAppointments.slice(1).map((apt) => {
                  const doc =
                    typeof apt.doctorId === 'object'
                      ? (apt.doctorId as AppointmentDoctorInfo)
                      : { name: 'Dr. Medical Consultant', specialty: 'General', clinicRoom: 'Room 101' };

                  return (
                    <div key={apt._id} className="py-3 flex items-center justify-between gap-3 text-xs">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-teal-50 border border-teal-100 flex items-center justify-center font-headline font-bold text-primary">
                          #{String(apt.tokenNumber).padStart(2, '0')}
                        </div>
                        <div>
                          <span className="font-bold text-on-surface block">{doc.name}</span>
                          <span className="text-on-surface-variant">
                            {formatKolkataDate(apt.start, { month: 'short', day: 'numeric' })} at{' '}
                            {formatKolkataTime(apt.start)} • {doc.specialty}
                          </span>
                        </div>
                      </div>

                      <Link to={`/appointments/${apt._id}/confirmed`}>
                        <Button variant="outline" size="sm" className="!px-2.5 !py-1 text-[11px]">
                          Pass
                        </Button>
                      </Link>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}

          {/* Recent Completed Consultations & Finalised Notes */}
          <Card variant="default" padding="lg" className="flex flex-col gap-4">
            <div className="flex items-center justify-between pb-2 border-b border-teal-100">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-secondary text-lg">clinical_notes</span>
                <h2 className="font-headline text-base font-bold text-on-surface">
                  Recent Consultations &amp; Shared Notes
                </h2>
              </div>
              <Link to="/patient/notes" className="text-xs font-bold text-secondary hover:underline">
                View all notes
              </Link>
            </div>

            {notes.length === 0 ? (
              <div className="py-6 text-center text-xs text-on-surface-variant">
                No finalized consultation notes have been shared yet. Notes written by your doctor will appear here after your visit.
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {notes.map((note) => {
                  const authorName =
                    typeof note.authorId === 'object' ? note.authorId.name : 'Treating Doctor';

                  return (
                    <div
                      key={note._id}
                      className="p-3.5 rounded-xl bg-teal-50/40 border border-teal-100/70 flex flex-col gap-2 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-on-surface">{authorName}</span>
                        <span className="text-[11px] text-on-surface-variant">
                          {formatKolkataDate(note.createdAt, {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })}
                        </span>
                      </div>
                      <p className="text-on-surface-variant leading-relaxed line-clamp-3">
                        {note.body}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>

        {/* Right Column (4 Cols): Profile Summary & Clinical Shortcuts */}
        <div className="lg:col-span-4 flex flex-col gap-6">
          {/* Profile Summary Card */}
          <Card variant="elevated" padding="lg" className="flex flex-col gap-4 border-teal-100/90 shadow-sm">
            <div className="flex items-center justify-between pb-2 border-b border-teal-100">
              <span className="font-headline text-sm font-bold text-on-surface">
                Patient Health Profile
              </span>
              <Link
                to="/patient/profile"
                className="text-xs font-semibold text-secondary hover:underline"
              >
                Edit
              </Link>
            </div>

            <div className="flex items-center gap-3">
              <Avatar name={user?.name || 'Patient'} size="lg" />
              <div className="flex flex-col min-w-0">
                <span className="font-headline text-base font-bold text-on-surface truncate">
                  {user?.name}
                </span>
                <span className="text-xs text-on-surface-variant truncate">{user?.email}</span>
                {patientRecord?.patientCode && (
                  <span className="text-[11px] font-mono font-semibold text-secondary mt-0.5">
                    {patientRecord.patientCode}
                  </span>
                )}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-surface-container-low border border-teal-100 flex flex-col gap-2 text-xs text-on-surface-variant">
              <div className="flex justify-between">
                <span>Phone:</span>
                <span className="font-semibold text-on-surface">
                  {user?.phone || patientRecord?.phone || 'Not provided'}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Date of Birth:</span>
                <span className="font-semibold text-on-surface">
                  {patientRecord?.dob || 'Not provided'}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Gender:</span>
                <span className="font-semibold text-on-surface capitalize">
                  {patientRecord?.gender || 'Not specified'}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Email Status:</span>
                <span
                  className={`font-semibold ${
                    user?.emailVerified ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {user?.emailVerified ? 'Verified' : 'Unverified'}
                </span>
              </div>
            </div>

            <Link to="/patient/profile" className="w-full">
              <Button variant="outline" size="sm" className="w-full">
                Manage Profile Details
              </Button>
            </Link>
          </Card>

          {/* Quick Desk Actions */}
          <Card variant="default" padding="md" className="flex flex-col gap-3">
            <span className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
              Clinic Shortcuts
            </span>

            <div className="flex flex-col gap-2">
              <Link
                to="/doctors"
                className="flex items-center gap-3 p-2.5 rounded-xl bg-surface-container-low hover:bg-teal-50 text-on-surface transition-colors"
              >
                <div className="w-8 h-8 rounded-lg bg-teal-100 text-primary flex items-center justify-center">
                  <span className="material-symbols-outlined text-base">search</span>
                </div>
                <div className="flex flex-col">
                  <span className="text-xs font-bold">Find a Doctor</span>
                  <span className="text-[11px] text-on-surface-variant">Explore clinic specialties</span>
                </div>
              </Link>

              <Link
                to="/patient/passes"
                className="flex items-center gap-3 p-2.5 rounded-xl bg-surface-container-low hover:bg-teal-50 text-on-surface transition-colors"
              >
                <div className="w-8 h-8 rounded-lg bg-teal-100 text-primary flex items-center justify-center">
                  <span className="material-symbols-outlined text-base">badge</span>
                </div>
                <div className="flex flex-col">
                  <span className="text-xs font-bold">Digital OPD Passes</span>
                  <span className="text-[11px] text-on-surface-variant">Access sequential queue passes</span>
                </div>
              </Link>

              <Link
                to="/patient/notes"
                className="flex items-center gap-3 p-2.5 rounded-xl bg-surface-container-low hover:bg-teal-50 text-on-surface transition-colors"
              >
                <div className="w-8 h-8 rounded-lg bg-teal-100 text-primary flex items-center justify-center">
                  <span className="material-symbols-outlined text-base">description</span>
                </div>
                <div className="flex flex-col">
                  <span className="text-xs font-bold">Consultation Notes</span>
                  <span className="text-[11px] text-on-surface-variant">Read shared doctor notes</span>
                </div>
              </Link>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
