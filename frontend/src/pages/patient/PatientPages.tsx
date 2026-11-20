import { PortalPlaceholder } from '../../components/PortalPlaceholder';

export function PatientOverviewPage() {
  return (
    <PortalPlaceholder
      title="Patient Overview"
      subtitle="Track your upcoming consultations, digital OPD queue tokens, and clinic updates"
      icon="space_dashboard"
    />
  );
}

export function PatientAppointmentsPage() {
  return (
    <PortalPlaceholder
      title="My Appointments"
      subtitle="View, reschedule, and manage your booked in-clinic doctor consultations"
      icon="calendar_month"
    />
  );
}

export function PatientOpdPassesPage() {
  return (
    <PortalPlaceholder
      title="Digital OPD Passes"
      subtitle="Access your active sequential queue tokens and live wait time tracking"
      icon="badge"
    />
  );
}

export function PatientNotesPage() {
  return (
    <PortalPlaceholder
      title="Consultation Notes"
      subtitle="Review notes and advice shared by your treating physicians"
      icon="description"
    />
  );
}

export function PatientProfilePage() {
  return (
    <PortalPlaceholder
      title="Patient Profile"
      subtitle="Manage your contact information and health record preferences"
      icon="person"
    />
  );
}
