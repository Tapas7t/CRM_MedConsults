import { Navigate, useLocation, Outlet, Link } from 'react-router-dom';
import { useAuth } from './AuthContext';
import { Spinner } from '../components/ui/Spinner';

export function RequireAuth() {
  const { user, doctorProfile, isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-surface gap-3">
        <Spinner size="lg" color="primary" />
        <p className="text-sm font-medium text-on-surface-variant font-sans">
          Validating medical session...
        </p>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/sign-in" state={{ from: location }} replace />;
  }

  // Handle unverified email for patient with clear banner (not a crash)
  const isUnverifiedPatient = user.role === 'patient' && !user.emailVerified;

  // Handle pending doctor approval with clear banner (not a crash)
  const isPendingDoctor =
    user.role === 'doctor' &&
    (user.status === 'pending' || doctorProfile?.approvalStatus === 'pending');

  return (
    <div className="flex flex-col min-h-screen">
      {isUnverifiedPatient && (
        <aside
          role="region"
          aria-label="Email verification notice"
          className="bg-secondary-container/40 border-b border-secondary/20 px-4 py-2.5 text-on-secondary-container flex items-center justify-between text-xs sm:text-sm font-medium shrink-0 z-40"
        >
          <div className="flex items-center gap-2 max-w-4xl mx-auto w-full">
            <span className="material-symbols-outlined text-[18px] text-secondary shrink-0">
              mark_email_unread
            </span>
            <span>
              Your email address is unverified. Check your email or request a new verification
              link to enable online doctor booking.
            </span>
            <Link
              to="/check-email"
              state={{ email: user.email }}
              className="ml-auto underline font-semibold text-secondary hover:text-on-secondary-container whitespace-nowrap"
            >
              Verify now
            </Link>
          </div>
        </aside>
      )}

      {isPendingDoctor && (
        <aside
          role="region"
          aria-label="Doctor profile under review notice"
          className="bg-amber-50 border-b border-amber-200 px-4 py-2.5 text-amber-900 flex items-center justify-between text-xs sm:text-sm font-medium shrink-0 z-40"
        >
          <div className="flex items-center gap-2 max-w-4xl mx-auto w-full">
            <span className="material-symbols-outlined text-[18px] text-amber-600 shrink-0">
              pending_actions
            </span>
            <span>
              Your doctor credential profile is under review by clinic administration. Your
              practice calendar and OPD queue will activate once approved.
            </span>
          </div>
        </aside>
      )}

      <Outlet />
    </div>
  );
}
