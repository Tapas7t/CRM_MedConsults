import { Navigate, Outlet } from 'react-router-dom';
import { useAuth, getDefaultRouteForRole } from './AuthContext';
import type { UserRole } from '../types';

interface RequireRoleProps {
  roles: UserRole[];
}

export function RequireRole({ roles }: RequireRoleProps) {
  const { user, isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return null;
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/sign-in" replace />;
  }

  if (!roles.includes(user.role)) {
    // Redirect user to their own role's home view
    const targetRoute = getDefaultRouteForRole(user.role);
    return <Navigate to={targetRoute} replace />;
  }

  return <Outlet />;
}
