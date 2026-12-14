import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate, useParams, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { PublicLayout } from '../layouts/PublicLayout';
import { AuthLayout } from '../layouts/AuthLayout';
import { PortalLayout } from '../layouts/PortalLayout';
import { RequireAuth } from '../auth/RequireAuth';
import { RequireRole } from '../auth/RequireRole';
import { Spinner } from '../components/ui/Spinner';

// Lazy-loaded Public & Auth Pages
const HomePage = lazy(() =>
  import('../pages/public/HomePage').then((m) => ({ default: m.HomePage }))
);
const SignInPage = lazy(() =>
  import('../pages/auth/SignInPage').then((m) => ({ default: m.SignInPage }))
);
const SignUpPage = lazy(() =>
  import('../pages/auth/SignUpPage').then((m) => ({ default: m.SignUpPage }))
);
const CheckEmailPage = lazy(() =>
  import('../pages/auth/CheckEmailPage').then((m) => ({ default: m.CheckEmailPage }))
);
const VerifyEmailPage = lazy(() =>
  import('../pages/auth/VerifyEmailPage').then((m) => ({ default: m.VerifyEmailPage }))
);
const ForgotPasswordPage = lazy(() =>
  import('../pages/auth/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage }))
);
const ResetPasswordPage = lazy(() =>
  import('../pages/auth/ResetPasswordPage').then((m) => ({ default: m.ResetPasswordPage }))
);
const TeamSignInPage = lazy(() =>
  import('../pages/auth/TeamSignInPage').then((m) => ({ default: m.TeamSignInPage }))
);
const JoinAsDoctorPage = lazy(() =>
  import('../pages/auth/JoinAsDoctorPage').then((m) => ({ default: m.JoinAsDoctorPage }))
);
const SetupPage = lazy(() =>
  import('../pages/auth/SetupPage').then((m) => ({ default: m.SetupPage }))
);
const DoctorsPage = lazy(() =>
  import('../pages/public/DoctorsPage').then((m) => ({ default: m.DoctorsPage }))
);
const PublicDoctorProfilePage = lazy(() =>
  import('../pages/public/DoctorProfilePage').then((m) => ({ default: m.DoctorProfilePage }))
);
const BookingConfirmedPage = lazy(() =>
  import('../pages/patient/BookingConfirmedPage').then((m) => ({ default: m.BookingConfirmedPage }))
);
const NotificationsPage = lazy(() =>
  import('../pages/notifications/NotificationsPage').then((m) => ({ default: m.NotificationsPage }))
);
const PrivacyPage = lazy(() =>
  import('../pages/public/PrivacyPage').then((m) => ({ default: m.PrivacyPage }))
);
const TermsPage = lazy(() =>
  import('../pages/public/TermsPage').then((m) => ({ default: m.TermsPage }))
);
const CookiePage = lazy(() =>
  import('../pages/public/CookiePage').then((m) => ({ default: m.CookiePage }))
);

// Lazy-loaded Patient Portal Pages
const PatientOverviewPage = lazy(() =>
  import('../pages/patient/PatientPages').then((m) => ({ default: m.PatientOverviewPage }))
);
const PatientAppointmentsPage = lazy(() =>
  import('../pages/patient/PatientPages').then((m) => ({ default: m.PatientAppointmentsPage }))
);
const PatientOpdPassesPage = lazy(() =>
  import('../pages/patient/PatientPages').then((m) => ({ default: m.PatientOpdPassesPage }))
);
const PatientNotesPage = lazy(() =>
  import('../pages/patient/PatientPages').then((m) => ({ default: m.PatientNotesPage }))
);
const PatientProfilePage = lazy(() =>
  import('../pages/patient/PatientPages').then((m) => ({ default: m.PatientProfilePage }))
);

// Lazy-loaded Doctor Portal Pages
const DoctorOverviewPage = lazy(() =>
  import('../pages/doctor/DoctorPages').then((m) => ({ default: m.DoctorOverviewPage }))
);
const DoctorCalendarPage = lazy(() =>
  import('../pages/doctor/DoctorPages').then((m) => ({ default: m.DoctorCalendarPage }))
);
const DoctorAvailabilityPage = lazy(() =>
  import('../pages/doctor/DoctorPages').then((m) => ({ default: m.DoctorAvailabilityPage }))
);
const DoctorTasksPage = lazy(() =>
  import('../pages/doctor/DoctorPages').then((m) => ({ default: m.DoctorTasksPage }))
);
const DoctorPatientsPage = lazy(() =>
  import('../pages/doctor/DoctorPages').then((m) => ({ default: m.DoctorPatientsPage }))
);
const DoctorPatientDetailPage = lazy(() =>
  import('../pages/doctor/DoctorPages').then((m) => ({ default: m.DoctorPatientDetailPage }))
);
const DoctorNotesPage = lazy(() =>
  import('../pages/doctor/DoctorPages').then((m) => ({ default: m.DoctorNotesPage }))
);
const DoctorProfilePage = lazy(() =>
  import('../pages/doctor/DoctorPages').then((m) => ({ default: m.DoctorProfilePage }))
);

// Lazy-loaded Staff Portal Pages
const StaffOverviewPage = lazy(() =>
  import('../pages/staff/StaffPages').then((m) => ({ default: m.StaffOverviewPage }))
);
const StaffLeadsPage = lazy(() =>
  import('../pages/staff/StaffPages').then((m) => ({ default: m.StaffLeadsPage }))
);
const StaffPatientsPage = lazy(() =>
  import('../pages/staff/StaffPages').then((m) => ({ default: m.StaffPatientsPage }))
);
const StaffDoctorsPage = lazy(() =>
  import('../pages/staff/StaffPages').then((m) => ({ default: m.StaffDoctorsPage }))
);
const Patient360Page = lazy(() =>
  import('../pages/staff/StaffPages').then((m) => ({ default: m.Patient360Page }))
);
const StaffAppointmentsPage = lazy(() =>
  import('../pages/staff/StaffPages').then((m) => ({ default: m.StaffAppointmentsPage }))
);
const StaffTasksPage = lazy(() =>
  import('../pages/staff/StaffPages').then((m) => ({ default: m.StaffTasksPage }))
);
const StaffReportsPage = lazy(() =>
  import('../pages/staff/StaffPages').then((m) => ({ default: m.StaffReportsPage }))
);

// Lazy-loaded Admin Portal Pages
const AdminOverviewPage = lazy(() =>
  import('../pages/admin/AdminPages').then((m) => ({ default: m.AdminOverviewPage }))
);
const AdminApprovalsPage = lazy(() =>
  import('../pages/admin/AdminPages').then((m) => ({ default: m.AdminApprovalsPage }))
);
const AdminDoctorsPage = lazy(() =>
  import('../pages/admin/AdminPages').then((m) => ({ default: m.AdminDoctorsPage }))
);
const AdminUsersPage = lazy(() =>
  import('../pages/admin/AdminPages').then((m) => ({ default: m.AdminUsersPage }))
);
const AdminAppointmentsPage = lazy(() =>
  import('../pages/admin/AdminPages').then((m) => ({ default: m.AdminAppointmentsPage }))
);
const AdminReportsPage = lazy(() =>
  import('../pages/admin/AdminPages').then((m) => ({ default: m.AdminReportsPage }))
);
const AdminSettingsPage = lazy(() =>
  import('../pages/admin/AdminPages').then((m) => ({ default: m.AdminSettingsPage }))
);
const AdminAuditLogPage = lazy(() =>
  import('../pages/admin/AdminPages').then((m) => ({ default: m.AdminAuditLogPage }))
);

// Error Page
const NotFoundPage = lazy(() =>
  import('../pages/error/NotFoundPage').then((m) => ({ default: m.NotFoundPage }))
);

function PageSuspenseFallback() {
  return (
    <div className="flex-1 min-h-[40vh] flex flex-col items-center justify-center p-8 gap-3">
      <Spinner size="lg" color="primary" />
      <span className="text-xs font-semibold text-on-surface-variant font-sans">
        Loading view...
      </span>
    </div>
  );
}

function LeadsRedirect() {
  const { leadId } = useParams();
  const location = useLocation();
  const target = leadId ? `/staff/leads?leadId=${leadId}` : `/staff/leads${location.search}`;
  return <Navigate to={target} replace />;
}

function TasksRedirect() {
  const location = useLocation();
  const { user } = useAuth();
  const target = user?.role === 'doctor' ? `/doctor/tasks${location.search}` : `/staff/tasks${location.search}`;
  return <Navigate to={target} replace />;
}

function AppointmentsRedirect() {
  const { user } = useAuth();
  if (user?.role === 'doctor') {
    return <Navigate to="/doctor/calendar" replace />;
  }
  if (user?.role === 'admin') {
    return <Navigate to="/admin/appointments" replace />;
  }
  if (user?.role === 'staff') {
    return <Navigate to="/staff/appointments" replace />;
  }
  return <Navigate to="/patient/appointments" replace />;
}

export function AppRoutes() {
  return (
    <Suspense fallback={<PageSuspenseFallback />}>
      <Routes>
        {/* Public Marketing Layout */}
        <Route element={<PublicLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/doctors" element={<DoctorsPage />} />
          <Route path="/doctors/:id" element={<PublicDoctorProfilePage />} />
          <Route path="/appointments/:id/confirmed" element={<BookingConfirmedPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/cookies" element={<CookiePage />} />
        </Route>

        {/* Public Authentication Layout */}
        <Route element={<AuthLayout />}>
          <Route path="/login" element={<Navigate to="/sign-in" replace />} />
          <Route path="/sign-in" element={<SignInPage />} />
          <Route path="/team/sign-in" element={<TeamSignInPage />} />
          <Route path="/setup" element={<SetupPage />} />
          <Route path="/join-as-doctor" element={<JoinAsDoctorPage />} />
          <Route path="/sign-up" element={<SignUpPage />} />
          <Route path="/check-email" element={<CheckEmailPage />} />
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/set-password" element={<ResetPasswordPage />} />
        </Route>

        {/* Authenticated Portal Routes */}
        <Route element={<RequireAuth />}>
          {/* Smart Notification & Legacy Path Redirects */}
          <Route path="/leads/:leadId" element={<LeadsRedirect />} />
          <Route path="/leads" element={<Navigate to="/staff/leads" replace />} />
          <Route path="/tasks" element={<TasksRedirect />} />
          <Route path="/appointments/:appointmentId" element={<AppointmentsRedirect />} />
          <Route path="/appointments" element={<AppointmentsRedirect />} />

          {/* Notifications Center for all authenticated roles */}
          <Route element={<PortalLayout />}>
            <Route path="/notifications" element={<NotificationsPage />} />
          </Route>

          {/* Patient Portal */}
          <Route element={<RequireRole roles={['patient']} />}>
            <Route element={<PortalLayout />}>
              <Route path="/patient" element={<PatientOverviewPage />} />
              <Route path="/patient/appointments" element={<PatientAppointmentsPage />} />
              <Route path="/patient/opd-passes" element={<PatientOpdPassesPage />} />
              <Route path="/patient/passes" element={<PatientOpdPassesPage />} />
              <Route path="/patient/notes" element={<PatientNotesPage />} />
              <Route path="/patient/profile" element={<PatientProfilePage />} />
            </Route>
          </Route>

          {/* Doctor Portal */}
          <Route element={<RequireRole roles={['doctor']} />}>
            <Route element={<PortalLayout />}>
              <Route path="/doctor" element={<DoctorOverviewPage />} />
              <Route path="/doctor/calendar" element={<DoctorCalendarPage />} />
              <Route path="/doctor/availability" element={<DoctorAvailabilityPage />} />
              <Route path="/doctor/tasks" element={<DoctorTasksPage />} />
              <Route path="/doctor/patients" element={<DoctorPatientsPage />} />
              <Route path="/doctor/patients/:id" element={<DoctorPatientDetailPage />} />
              <Route path="/doctor/notes" element={<DoctorNotesPage />} />
              <Route path="/doctor/profile" element={<DoctorProfilePage />} />
            </Route>
          </Route>

          {/* Reception Staff Portal */}
          <Route element={<RequireRole roles={['staff', 'admin']} />}>
            <Route element={<PortalLayout />}>
              <Route path="/staff" element={<StaffOverviewPage />} />
              <Route path="/staff/leads" element={<StaffLeadsPage />} />
              <Route path="/staff/patients" element={<StaffPatientsPage />} />
              <Route path="/staff/patients/:id" element={<Patient360Page />} />
              <Route path="/staff/doctors" element={<StaffDoctorsPage />} />
              <Route path="/staff/appointments" element={<StaffAppointmentsPage />} />
              <Route path="/staff/tasks" element={<StaffTasksPage />} />
              <Route path="/staff/reports" element={<StaffReportsPage />} />
            </Route>
          </Route>

          {/* Admin Portal */}
          <Route element={<RequireRole roles={['admin']} />}>
            <Route element={<PortalLayout />}>
              <Route path="/admin" element={<AdminOverviewPage />} />
              <Route path="/admin/approvals" element={<AdminApprovalsPage />} />
              <Route path="/admin/doctors" element={<AdminDoctorsPage />} />
              <Route path="/admin/users" element={<AdminUsersPage />} />
              <Route path="/admin/appointments" element={<AdminAppointmentsPage />} />
              <Route path="/admin/reports" element={<AdminReportsPage />} />
              <Route path="/admin/settings" element={<AdminSettingsPage />} />
              <Route path="/admin/audit-log" element={<AdminAuditLogPage />} />
            </Route>
          </Route>
        </Route>

        {/* 404 Catch-all */}
        <Route path="/404" element={<NotFoundPage />} />
        <Route path="*" element={<Navigate to="/404" replace />} />
      </Routes>
    </Suspense>
  );
}
