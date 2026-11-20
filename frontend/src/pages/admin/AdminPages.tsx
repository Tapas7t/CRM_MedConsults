import { PortalPlaceholder } from '../../components/PortalPlaceholder';

export function AdminOverviewPage() {
  return (
    <PortalPlaceholder
      title="Admin Console"
      subtitle="Clinic-wide operational health, doctor availability, and system telemetry"
      icon="space_dashboard"
    />
  );
}

export function AdminApprovalsPage() {
  return (
    <PortalPlaceholder
      title="Doctor Approvals"
      subtitle="Review practitioner registrations, verify medical council numbers, and approve accounts"
      icon="verified_user"
    />
  );
}

export function AdminDoctorsPage() {
  return (
    <PortalPlaceholder
      title="Doctors Directory"
      subtitle="Manage all clinic doctors, consultation fees, and practice active states"
      icon="stethoscope"
    />
  );
}

export function AdminUsersPage() {
  return (
    <PortalPlaceholder
      title="Users Directory"
      subtitle="Directory of all clinic patient and staff accounts with access controls"
      icon="manage_accounts"
    />
  );
}

export function AdminAppointmentsPage() {
  return (
    <PortalPlaceholder
      title="All Clinic Appointments"
      subtitle="Comprehensive view across all doctor schedules and appointment outcomes"
      icon="calendar_month"
    />
  );
}

export function AdminReportsPage() {
  return (
    <PortalPlaceholder
      title="Reports & Analytics"
      subtitle="Advanced analytics, doctor workload distribution, no-show trends, and CSV export"
      icon="analytics"
    />
  );
}

export function AdminSettingsPage() {
  return (
    <PortalPlaceholder
      title="Settings & Audit Log"
      subtitle="Clinic working hours, cancellation policies, and immutable system audit trail"
      icon="settings"
    />
  );
}
