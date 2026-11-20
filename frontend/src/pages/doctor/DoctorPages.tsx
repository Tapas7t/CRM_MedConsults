import { PortalPlaceholder } from '../../components/PortalPlaceholder';

export function DoctorOverviewPage() {
  return (
    <PortalPlaceholder
      title="Doctor Overview"
      subtitle="Today's consultation schedule, active OPD queue token, and patient visits"
      icon="space_dashboard"
    />
  );
}

export function DoctorCalendarPage() {
  return (
    <PortalPlaceholder
      title="Appointments Calendar"
      subtitle="Manage your daily and weekly consultation timetable and room bookings"
      icon="calendar_month"
    />
  );
}

export function DoctorPatientsPage() {
  return (
    <PortalPlaceholder
      title="Assigned Patients"
      subtitle="Review patient visit history and previous consultation records"
      icon="group"
    />
  );
}

export function DoctorAvailabilityPage() {
  return (
    <PortalPlaceholder
      title="Availability & Hours"
      subtitle="Configure weekly consultation slots and register planned leave dates"
      icon="schedule"
    />
  );
}

export function DoctorNotesPage() {
  return (
    <PortalPlaceholder
      title="Clinical Notes"
      subtitle="Draft, amend, and finalise patient clinical and shared consultation records"
      icon="description"
    />
  );
}

export function DoctorProfilePage() {
  return (
    <PortalPlaceholder
      title="Doctor Profile"
      subtitle="Update professional qualifications, consultation fees, and specialties"
      icon="person"
    />
  );
}
