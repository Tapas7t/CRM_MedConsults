import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { Avatar } from '../components/ui/Avatar';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { NotificationBell } from '../components/notifications/NotificationBell';
import { RouteErrorBoundary } from '../components/RouteErrorBoundary';
import type { UserRole } from '../types';

interface NavItem {
  label: string;
  path: string;
  icon: string;
}

const ROLE_NAV_CONFIG: Record<UserRole, { title: string; items: NavItem[] }> = {
  patient: {
    title: 'Patient Portal',
    items: [
      { label: 'Overview', path: '/patient', icon: 'space_dashboard' },
      { label: 'Appointments', path: '/patient/appointments', icon: 'calendar_month' },
      { label: 'OPD Passes', path: '/patient/opd-passes', icon: 'badge' },
      { label: 'Notes', path: '/patient/notes', icon: 'description' },
      { label: 'Profile', path: '/patient/profile', icon: 'person' },
    ],
  },
  doctor: {
    title: 'Doctor Suite',
    items: [
      { label: 'Overview', path: '/doctor', icon: 'space_dashboard' },
      { label: 'Calendar', path: '/doctor/calendar', icon: 'calendar_month' },
      { label: 'Patients', path: '/doctor/patients', icon: 'group' },
      { label: 'Availability', path: '/doctor/availability', icon: 'schedule' },
      { label: 'Notes', path: '/doctor/notes', icon: 'description' },
      { label: 'Profile', path: '/doctor/profile', icon: 'person' },
    ],
  },
  staff: {
    title: 'Reception CRM',
    items: [
      { label: 'Overview', path: '/staff', icon: 'space_dashboard' },
      { label: 'Leads', path: '/staff/leads', icon: 'filter_alt' },
      { label: 'Patients', path: '/staff/patients', icon: 'group' },
      { label: 'Appointments', path: '/staff/appointments', icon: 'calendar_month' },
      { label: 'Tasks', path: '/staff/tasks', icon: 'task_alt' },
      { label: 'Reports', path: '/staff/reports', icon: 'bar_chart' },
    ],
  },
  admin: {
    title: 'Admin Console',
    items: [
      { label: 'Overview', path: '/admin', icon: 'space_dashboard' },
      { label: 'Doctor Approvals', path: '/admin/approvals', icon: 'verified_user' },
      { label: 'Doctors', path: '/admin/doctors', icon: 'stethoscope' },
      { label: 'Users', path: '/admin/users', icon: 'manage_accounts' },
      { label: 'Appointments', path: '/admin/appointments', icon: 'calendar_month' },
      { label: 'Reports', path: '/admin/reports', icon: 'analytics' },
      { label: 'Settings', path: '/admin/settings', icon: 'settings' },
    ],
  },
};

export function PortalLayout() {
  const { user, logout } = useAuth();
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  if (!user) return null;

  const currentRole = user.role;
  const navConfig = ROLE_NAV_CONFIG[currentRole];

  const handleLogout = async () => {
    await logout();
    navigate('/sign-in');
  };

  const roleBadgeVariants = {
    patient: 'teal',
    doctor: 'info',
    staff: 'warning',
    admin: 'primary',
  } as const;

  const renderNavLinks = (onItemClick?: () => void) => (
    <nav className="flex flex-col gap-1 px-3 py-4 flex-1">
      {navConfig.items.map((item) => (
        <NavLink
          key={item.path}
          to={item.path}
          end={item.path === `/${currentRole}`}
          onClick={onItemClick}
          className={({ isActive }) =>
            `flex items-center gap-3 px-3.5 py-2.5 rounded-xl font-medium text-sm transition-all outline-none ${
              isActive
                ? 'bg-secondary text-on-secondary font-semibold shadow-sm'
                : 'text-on-primary-container/80 hover:text-on-primary hover:bg-on-primary/10'
            }`
          }
        >
          <span className="material-symbols-outlined text-[20px] shrink-0">
            {item.icon}
          </span>
          <span>{item.label}</span>
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen flex bg-[#F4FBF9] font-sans text-[#0F292B]">
      {/* Desktop Sidebar (Deep Forest Teal: #0D3B3E) */}
      <aside className="hidden lg:flex flex-col w-64 bg-[#0D3B3E] text-white border-r border-[#154D51] shrink-0 sticky top-0 h-screen select-none">
        {/* Brand Header */}
        <div className="h-20 flex items-center gap-3 px-6 border-b border-white/10">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#3FA396] to-[#B5EAE0] flex items-center justify-center text-[#0D3B3E] font-headline font-bold text-base shadow-sm">
            MC
          </div>
          <div className="flex flex-col">
            <span className="font-headline font-bold text-white text-base leading-tight">
              MedConsults
            </span>
            <div className="flex items-center gap-1.5 mt-0.5">
              <Badge variant={roleBadgeVariants[currentRole]} size="sm">
                {navConfig.title}
              </Badge>
            </div>
          </div>
        </div>

        {/* Navigation list */}
        {renderNavLinks()}

        {/* User Card & Sign Out */}
        <div className="p-4 border-t border-white/10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <Avatar name={user.name} size="md" />
            <div className="flex flex-col min-w-0">
              <span className="text-xs font-semibold text-white truncate">
                {user.name}
              </span>
              <span className="text-[11px] text-teal-200/80 truncate capitalize">
                {user.role}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Sign Out"
            className="p-1.5 rounded-lg text-teal-200 hover:text-white hover:bg-white/10 transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]">logout</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer (Slide-out) */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm"
            onClick={() => setMobileDrawerOpen(false)}
          />

          {/* Drawer content */}
          <div className="relative w-72 max-w-[80vw] bg-[#0D3B3E] text-white flex flex-col h-full z-10 shadow-2xl">
            <div className="h-16 flex items-center justify-between px-5 border-b border-white/10">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-[#3FA396] text-white flex items-center justify-center font-bold text-sm">
                  MC
                </div>
                <span className="font-headline font-bold text-white text-sm">
                  {navConfig.title}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                className="text-teal-200 hover:text-white p-1"
                aria-label="Close menu"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            {renderNavLinks(() => setMobileDrawerOpen(false))}

            <div className="p-4 border-t border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2 min-w-0">
                <Avatar name={user.name} size="sm" />
                <span className="text-xs font-semibold text-white truncate">
                  {user.name}
                </span>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleLogout}
                className="!text-xs text-white hover:bg-white/10"
              >
                Sign out
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Viewport */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="h-16 bg-white/90 backdrop-blur-md border-b border-teal-100/60 px-4 sm:px-6 lg:px-8 flex items-center justify-between sticky top-0 z-30 shadow-xs">
          <div className="flex items-center gap-3">
            {/* Mobile Hamburger toggle */}
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className="lg:hidden p-2 rounded-lg text-[#0F292B] hover:bg-teal-50"
              aria-label="Open sidebar menu"
            >
              <span className="material-symbols-outlined text-[22px]">menu</span>
            </button>

            {/* Breadcrumb / Location Indicator */}
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-xs font-semibold text-[#4A6062]">
                Bandra West OPD Live
              </span>
            </div>
          </div>

          {/* Right actions: Notification Bell, User pill & Sign out */}
          <div className="flex items-center gap-3">
            <NotificationBell />

            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#F4FBF9] border border-teal-100">
              <Avatar name={user.name} size="sm" />
              <div className="flex flex-col text-left">
                <span className="text-xs font-bold text-[#0F292B] leading-tight">
                  {user.name}
                </span>
                <span className="text-[10px] text-[#4A6062] capitalize">
                  {user.role}
                </span>
              </div>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={handleLogout}
              className="!px-3 !py-1 text-xs"
            >
              <span className="material-symbols-outlined text-[16px]">logout</span>
              <span className="hidden sm:inline">Sign out</span>
            </Button>
          </div>
        </header>

        {/* Body Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full">
          <RouteErrorBoundary locationKey={location.pathname}>
            <Outlet />
          </RouteErrorBoundary>
        </main>
      </div>
    </div>
  );
}
