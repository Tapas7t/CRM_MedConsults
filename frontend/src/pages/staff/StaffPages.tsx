import { PortalPlaceholder } from '../../components/PortalPlaceholder';

export function StaffOverviewPage() {
  return (
    <PortalPlaceholder
      title="Reception CRM Overview"
      subtitle="Live OPD patient check-ins, waiting room queue status, and daily summary"
      icon="space_dashboard"
    />
  );
}

export function StaffLeadsPage() {
  return (
    <PortalPlaceholder
      title="Leads Pipeline"
      subtitle="Track patient enquiries, intake stages, and consultation conversion funnel"
      icon="filter_alt"
    />
  );
}

export function StaffPatientsPage() {
  return (
    <PortalPlaceholder
      title="Patient 360 Records"
      subtitle="Directory of clinic patients with contact details and visit records"
      icon="group"
    />
  );
}

export function StaffAppointmentsPage() {
  return (
    <PortalPlaceholder
      title="Clinic Schedule"
      subtitle="Reception desk calendar, walk-in registrations, and doctor attendance"
      icon="calendar_month"
    />
  );
}

export function StaffTasksPage() {
  return (
    <PortalPlaceholder
      title="Tasks & Follow-ups"
      subtitle="Daily administrative tasks, patient enquiry callbacks, and lab reminders"
      icon="task_alt"
    />
  );
}

export function StaffReportsPage() {
  return (
    <PortalPlaceholder
      title="Reception Reports"
      subtitle="Basic clinic intake metrics, lead sources, and queue throughput"
      icon="bar_chart"
    />
  );
}
