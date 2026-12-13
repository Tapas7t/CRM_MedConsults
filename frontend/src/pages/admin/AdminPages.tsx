// Admin portal page entry points (lazy-loaded from routes/index.tsx)
export { AdminOverviewPage } from './AdminOverviewPage';
export { AdminApprovalsPage } from './AdminApprovalsPage';
export { AdminDoctorsPage } from './AdminDoctorsPage';
export { AdminUsersPage } from './AdminUsersPage';
export { AdminReportsPage } from './AdminReportsPage';
export { AdminSettingsPage } from './AdminSettingsPage';
export { AdminAuditLogPage } from './AdminAuditLogPage';

// Admin appointments reuse the reception schedule; the API applies admin permissions
// (reschedule, cancel, check-in, no-show) and omits the visit reason for admin.
export { StaffAppointmentsPage as AdminAppointmentsPage } from '../staff/StaffAppointmentsPage';
