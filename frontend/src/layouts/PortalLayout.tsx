import { useState, useEffect, useRef } from 'react';
import { NavLink, Outlet, useLocation, useNavigate, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../auth/AuthContext';
import { Avatar } from '../components/ui/Avatar';
import { Button } from '../components/ui/Button';
import { NotificationBell } from '../components/notifications/NotificationBell';
import { RouteErrorBoundary } from '../components/RouteErrorBoundary';
import { api } from '../lib/api';
import type { UserRole, ApiSuccessResponse, DoctorPublic, AppointmentsSummaryData } from '../types';

export interface NavItemConfig {
  label: string;
  path: string;
  icon: string;
  isNotification?: boolean;
  badgeCount?: number;
}

export interface NavSectionConfig {
  label?: string;
  items: NavItemConfig[];
}

export interface RolePortalConfig {
  title: string;
  hasClinicNow?: boolean;
  sections: NavSectionConfig[];
  pinnedItems?: NavItemConfig[];
}

export const ROLE_NAV_CONFIG: Record<UserRole, RolePortalConfig> = {
  staff: {
    title: 'Reception CRM',
    hasClinicNow: true,
    sections: [
      {
        label: 'WORKSPACE',
        items: [
          { label: 'Overview', path: '/staff', icon: 'space_dashboard' },
          { label: 'Appointments', path: '/staff/appointments', icon: 'calendar_month' },
          { label: 'Tasks', path: '/staff/tasks', icon: 'task_alt' },
        ],
      },
      {
        label: 'PEOPLE',
        items: [
          { label: 'Leads', path: '/staff/leads', icon: 'filter_alt' },
          { label: 'Patients', path: '/staff/patients', icon: 'group' },
        ],
      },
      {
        label: 'INBOX',
        items: [
          { label: 'Notifications', path: '/notifications', icon: 'notifications', isNotification: true },
        ],
      },
    ],
    pinnedItems: [
      { label: 'Reports', path: '/staff/reports', icon: 'bar_chart' },
    ],
  },
  patient: {
    title: 'Patient Portal',
    hasClinicNow: false,
    sections: [
      {
        label: 'WORKSPACE',
        items: [
          { label: 'Overview', path: '/patient', icon: 'space_dashboard' },
          { label: 'Appointments', path: '/patient/appointments', icon: 'calendar_month' },
          { label: 'OPD Passes', path: '/patient/opd-passes', icon: 'badge' },
          { label: 'Notes', path: '/patient/notes', icon: 'description' },
        ],
      },
      {
        label: 'INBOX',
        items: [
          { label: 'Notifications', path: '/notifications', icon: 'notifications', isNotification: true },
        ],
      },
    ],
    pinnedItems: [
      { label: 'Profile', path: '/patient/profile', icon: 'person' },
    ],
  },
  doctor: {
    title: 'Doctor Suite',
    hasClinicNow: false,
    sections: [
      {
        label: 'CLINICAL',
        items: [
          { label: 'Overview', path: '/doctor', icon: 'space_dashboard' },
          { label: 'Calendar', path: '/doctor/calendar', icon: 'calendar_month' },
          { label: 'Patients', path: '/doctor/patients', icon: 'group' },
          { label: 'Availability', path: '/doctor/availability', icon: 'schedule' },
          { label: 'Notes', path: '/doctor/notes', icon: 'description' },
        ],
      },
      {
        label: 'INBOX',
        items: [
          { label: 'Notifications', path: '/notifications', icon: 'notifications', isNotification: true },
        ],
      },
    ],
    pinnedItems: [
      { label: 'Profile', path: '/doctor/profile', icon: 'person' },
    ],
  },
  admin: {
    title: 'Admin Console',
    hasClinicNow: false,
    sections: [
      {
        label: 'MANAGEMENT',
        items: [
          { label: 'Overview', path: '/admin', icon: 'space_dashboard' },
          { label: 'Doctor Approvals', path: '/admin/approvals', icon: 'verified_user' },
          { label: 'Doctors', path: '/admin/doctors', icon: 'stethoscope' },
          { label: 'Users', path: '/admin/users', icon: 'manage_accounts' },
          { label: 'Appointments', path: '/admin/appointments', icon: 'calendar_month' },
        ],
      },
      {
        label: 'INBOX',
        items: [
          { label: 'Notifications', path: '/notifications', icon: 'notifications', isNotification: true },
        ],
      },
    ],
    pinnedItems: [
      { label: 'Reports', path: '/admin/reports', icon: 'analytics' },
      { label: 'Settings', path: '/admin/settings', icon: 'settings' },
    ],
  },
};

function getPageTitle(pathname: string, defaultTitle: string): string {
  if (pathname === '/staff') return 'Reception Overview';
  if (pathname.startsWith('/staff/appointments')) return 'Appointments Schedule';
  if (pathname.startsWith('/staff/tasks')) return 'Staff Tasks & Follow-ups';
  if (pathname.startsWith('/staff/leads')) return 'Leads Pipeline';
  if (pathname.startsWith('/staff/patients')) return 'Patients Directory';
  if (pathname.startsWith('/staff/reports')) return 'Reception & Intake Reports';
  if (pathname.startsWith('/notifications')) return 'Notifications Center';
  if (pathname === '/patient') return 'Patient Overview';
  if (pathname.startsWith('/patient/appointments')) return 'My Appointments';
  if (pathname.startsWith('/patient/opd-passes') || pathname.startsWith('/patient/passes')) return 'Digital OPD Passes';
  if (pathname.startsWith('/patient/notes')) return 'Consultation Notes';
  if (pathname.startsWith('/patient/profile')) return 'Patient Profile';
  if (pathname === '/doctor') return 'Doctor Suite Overview';
  if (pathname.startsWith('/doctor/calendar')) return 'Clinical Calendar';
  if (pathname.startsWith('/doctor/patients')) return 'Assigned Patients';
  if (pathname.startsWith('/doctor/availability')) return 'Schedule & Availability';
  if (pathname.startsWith('/doctor/notes')) return 'Clinical Notes';
  if (pathname.startsWith('/doctor/profile')) return 'Doctor Profile';
  if (pathname === '/admin') return 'Admin Overview';
  if (pathname.startsWith('/admin/approvals')) return 'Doctor Approvals';
  if (pathname.startsWith('/admin/doctors')) return 'Doctor Directory';
  if (pathname.startsWith('/admin/users')) return 'User Management';
  if (pathname.startsWith('/admin/appointments')) return 'Clinic Appointments';
  if (pathname.startsWith('/admin/reports')) return 'Administrative Reports';
  if (pathname.startsWith('/admin/settings')) return 'Clinic Settings';

  return defaultTitle;
}

export function PortalLayout() {
  const { user, logout } = useAuth();
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('portal_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });

  const navigate = useNavigate();
  const location = useLocation();

  const toggleCollapse = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('portal_sidebar_collapsed', String(next));
      } catch {
        // Ignore localStorage errors
      }
      return next;
    });
  };

  // Close mobile drawer on route change
  useEffect(() => {
    setMobileDrawerOpen(false);
  }, [location.pathname]);

  // Live queries for "Clinic now" glass card (staff only)
  const isStaff = user?.role === 'staff';
  const [doctorsPopoverOpen, setDoctorsPopoverOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);
  const popoverTriggerRef = useRef<HTMLButtonElement>(null);

  const { data: doctors = [] } = useQuery({
    queryKey: ['doctors', 'clinic-now'],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<{ doctors: DoctorPublic[] }>>('/doctors');
      return res.data.data.doctors || [];
    },
    refetchInterval: 30000,
    enabled: isStaff,
  });

  const { data: apptSummary } = useQuery({
    queryKey: ['appointments-summary', 'clinic-now'],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<AppointmentsSummaryData>>('/appointments/summary');
      return res.data.data;
    },
    refetchInterval: 30000,
    enabled: isStaff,
  });

  const { data: newLeadsData } = useQuery({
    queryKey: ['leads-new-count'],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<{ pagination?: { total?: number } }>>('/leads?stage=new&limit=1');
      return res.data.data;
    },
    refetchInterval: 30000,
    enabled: isStaff,
  });

  const { data: tasksData } = useQuery({
    queryKey: ['tasks-due-today', 'clinic-now'],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<{ total?: number }>>('/tasks?tab=today');
      return res.data.data;
    },
    refetchInterval: 30000,
    enabled: isStaff,
  });

  // Close doctors popover on outside click or Escape
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(event.target as Node) &&
        popoverTriggerRef.current &&
        !popoverTriggerRef.current.contains(event.target as Node)
      ) {
        setDoctorsPopoverOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setDoctorsPopoverOpen(false);
        popoverTriggerRef.current?.focus();
      }
    }
    if (doctorsPopoverOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [doctorsPopoverOpen]);

  if (!user) return null;

  const currentRole = user.role;
  const navConfig = ROLE_NAV_CONFIG[currentRole] || ROLE_NAV_CONFIG.staff;
  const pageTitle = getPageTitle(location.pathname, navConfig.title);

  // Doctors on duty: only count online doctors among those scheduled on duty
  const summaryDoctors = apptSummary?.doctors;
  const onlineDoctors = summaryDoctors ? summaryDoctors.online : doctors.filter((d) => d.isOnline).length;
  const totalDoctors = summaryDoctors ? summaryDoctors.total : Math.min(doctors.length, 4);
  const doctorsList = summaryDoctors?.list || doctors.slice(0, 4);

  const patientsWaiting = apptSummary?.counts?.checked_in ?? 0;
  const tasksDueToday = tasksData?.total ?? 0;
  const newInquiriesCount = newLeadsData?.pagination?.total ?? 0;

  const handleLogout = async () => {
    await logout();
    navigate('/sign-in');
  };

  // Nav Item Renderer
  const renderNavItem = (item: NavItemConfig, collapsed: boolean, onItemClick?: () => void) => {
    if (item.isNotification) {
      return (
        <NotificationBell
          key={item.path}
          variant="sidebar"
          collapsed={collapsed}
          onItemClick={onItemClick}
          isActive={location.pathname === item.path}
        />
      );
    }

    const isLeads = item.path === '/staff/leads';
    const badgeCount = isLeads ? newInquiriesCount : item.badgeCount;

    return (
      <NavLink
        key={item.path}
        to={item.path}
        end={item.path === `/${currentRole}`}
        onClick={onItemClick}
        title={collapsed ? item.label : undefined}
        aria-label={collapsed ? item.label : undefined}
        className={({ isActive }) =>
          `flex items-center ${
            collapsed ? 'justify-center p-2.5' : 'gap-3 px-3.5 py-2.5'
          } rounded-xl font-medium text-sm transition-all outline-none focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-offset-1 focus-visible:ring-offset-primary relative ${
            isActive
              ? 'bg-white/15 text-white font-semibold backdrop-blur-sm border border-white/10 shadow-xs'
              : 'text-white/80 hover:text-white hover:bg-white/10'
          }`
        }
      >
        {({ isActive }) => (
          <>
            {isActive && (
              <span
                className="absolute left-0 top-1.5 bottom-1.5 w-1 bg-secondary rounded-r-full"
                aria-hidden="true"
              />
            )}
            <span className="material-symbols-outlined text-[20px] shrink-0" aria-hidden="true">
              {item.icon}
            </span>
            {!collapsed && (
              <div className="flex items-center justify-between flex-1 min-w-0">
                <span className="truncate">{item.label}</span>
                {Boolean(badgeCount && badgeCount > 0) && (
                  <span
                    data-testid={`${item.label.toLowerCase()}-badge`}
                    className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-secondary text-[#0D3B3E] shrink-0"
                  >
                    {badgeCount}
                  </span>
                )}
              </div>
            )}
            {collapsed && Boolean(badgeCount && badgeCount > 0) && (
              <span
                data-testid={`${item.label.toLowerCase()}-badge-dot`}
                className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-secondary"
                aria-hidden="true"
              />
            )}
          </>
        )}
      </NavLink>
    );
  };

  // Navigation Sections Renderer
  const renderNavSections = (collapsed: boolean, onItemClick?: () => void) => (
    <div className="flex flex-col gap-5 px-3 py-3">
      {navConfig.sections.map((section, idx) => (
        <div key={section.label || idx} className="flex flex-col gap-1">
          {section.label && !collapsed && (
            <span className="px-3 py-1 text-[10px] font-bold text-teal-200/60 uppercase tracking-wider select-none">
              {section.label}
            </span>
          )}
          {section.items.map((item) => renderNavItem(item, collapsed, onItemClick))}
        </div>
      ))}
    </div>
  );

  return (
    <div className="min-h-screen flex bg-gradient-to-br from-surface-dim via-surface-container-low to-surface-container font-sans text-on-surface">
      {/* ========================================================
          DESKTOP GLASS SIDEBAR
          Width: 264px expanded, 72px collapsed.
          Semi-transparent deep teal with 16px backdrop blur,
          1px soft border, inner highlight, and solid fallback.
          ======================================================== */}
      <aside
        data-testid="portal-sidebar"
        className={`hidden lg:flex flex-col shrink-0 sticky top-0 h-screen select-none z-40 transition-all duration-300 ease-in-out border-r border-white/10 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12),inset_-1px_0_0_0_rgba(255,255,255,0.06)] bg-primary/85 backdrop-blur-[16px] supports-[backdrop-filter]:bg-primary/80 supports-[not(backdrop-filter)]:bg-primary text-white ${
          isCollapsed ? 'w-[72px]' : 'w-[264px]'
        }`}
      >
        {/* Brand Header */}
        <div
          className={`h-20 flex items-center border-b border-white/10 shrink-0 ${
            isCollapsed ? 'flex-col justify-center gap-1 px-2' : 'justify-between px-5'
          }`}
        >
          <Link
            to="/"
            aria-label="MedConsults home"
            title="MedConsults home"
            className="flex items-center gap-3 p-1 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-offset-2 focus-visible:ring-offset-primary transition-all group min-w-0"
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-secondary to-primary-fixed flex items-center justify-center text-primary font-headline font-bold text-base shadow-sm shrink-0">
              MC
            </div>
            {!isCollapsed && (
              <div className="flex flex-col min-w-0">
                <span className="font-headline font-bold text-white text-base leading-tight group-hover:text-teal-100 transition-colors truncate">
                  MedConsults
                </span>
                <span className="text-[10px] font-semibold text-teal-200/80 uppercase tracking-wider mt-0.5 truncate">
                  {navConfig.title}
                </span>
              </div>
            )}
          </Link>

          {/* Collapse Toggle Button */}
          <button
            type="button"
            onClick={toggleCollapse}
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="p-1.5 rounded-lg text-teal-200 hover:text-white hover:bg-white/10 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">
              {isCollapsed ? 'chevron_right' : 'chevron_left'}
            </span>
          </button>
        </div>

        {/* Scrollable Navigation Area */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden flex flex-col scrollbar-thin scrollbar-thumb-white/10">
          {/* Main Sections */}
          {renderNavSections(isCollapsed)}

          {/* Flexible Spacer */}
          <div className="flex-1 min-h-4" />

          {/* "Clinic Now" Compact Glass Card */}
          {navConfig.hasClinicNow && (
            <div className="mt-auto mb-2 relative">
              {isCollapsed ? (
                <div
                  className="flex justify-center px-2 py-1"
                  title={`Clinic now: ${onlineDoctors}/${totalDoctors} doctors online, ${patientsWaiting} waiting, ${tasksDueToday} tasks today`}
                >
                  <button
                    ref={popoverTriggerRef}
                    onClick={() => setDoctorsPopoverOpen((v) => !v)}
                    className="p-2.5 rounded-xl bg-white/5 border border-white/10 text-teal-200 hover:text-white hover:bg-white/10 transition-colors flex items-center justify-center relative focus-visible:ring-2 focus-visible:ring-secondary outline-none cursor-pointer"
                    aria-label={`Clinic now: ${onlineDoctors}/${totalDoctors} doctors online, ${patientsWaiting} waiting, ${tasksDueToday} tasks today`}
                    aria-expanded={doctorsPopoverOpen}
                    aria-haspopup="dialog"
                  >
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">monitoring</span>
                    {patientsWaiting > 0 && (
                      <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-400 border border-primary animate-pulse" />
                    )}
                  </button>
                </div>
              ) : (
                <div
                  data-testid="clinic-now-card"
                  className="mx-3 p-3.5 rounded-2xl bg-white/5 border border-white/10 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12)] backdrop-blur-sm flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between text-[10px] font-bold text-teal-200/70 uppercase tracking-wider px-1">
                    <span>Clinic Now</span>
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" aria-hidden="true" />
                  </div>
                  <div className="flex flex-col gap-1">
                    <button
                      type="button"
                      ref={popoverTriggerRef}
                      onClick={() => setDoctorsPopoverOpen((v) => !v)}
                      aria-expanded={doctorsPopoverOpen}
                      aria-haspopup="dialog"
                      className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-teal-100 hover:text-white hover:bg-white/10 transition-colors group focus-visible:ring-2 focus-visible:ring-secondary outline-none cursor-pointer text-left"
                    >
                      <span className="flex items-center gap-2 text-xs">
                        <span className="material-symbols-outlined text-[16px] text-teal-300 group-hover:scale-110 transition-transform" aria-hidden="true">
                          stethoscope
                        </span>
                        Doctors online
                      </span>
                      <span className="font-mono font-bold text-xs text-white group-hover:text-teal-200">
                        {onlineDoctors}/{totalDoctors}
                      </span>
                    </button>
                    <Link
                      to="/staff/appointments"
                      className="flex items-center justify-between px-2.5 py-1.5 rounded-xl text-teal-100 hover:text-white hover:bg-white/10 transition-colors group focus-visible:ring-2 focus-visible:ring-secondary outline-none"
                    >
                      <span className="flex items-center gap-2 text-xs">
                        <span className="material-symbols-outlined text-[16px] text-teal-300 group-hover:scale-110 transition-transform" aria-hidden="true">
                          hourglass_top
                        </span>
                        Patients waiting
                      </span>
                      <span className="font-mono font-bold text-xs text-white group-hover:text-teal-200">
                        {patientsWaiting}
                      </span>
                    </Link>
                    <Link
                      to="/staff/tasks"
                      className="flex items-center justify-between px-2.5 py-1.5 rounded-xl text-teal-100 hover:text-white hover:bg-white/10 transition-colors group focus-visible:ring-2 focus-visible:ring-secondary outline-none"
                    >
                      <span className="flex items-center gap-2 text-xs">
                        <span className="material-symbols-outlined text-[16px] text-teal-300 group-hover:scale-110 transition-transform" aria-hidden="true">
                          assignment
                        </span>
                        Tasks due today
                      </span>
                      <span className="font-mono font-bold text-xs text-white group-hover:text-teal-200">
                        {tasksDueToday}
                      </span>
                    </Link>
                  </div>
                </div>
              )}

              {/* Doctors Online Popover */}
              {doctorsPopoverOpen && (
                <div
                  ref={popoverRef}
                  role="dialog"
                  aria-label="Clinicians on Duty"
                  className="absolute left-full ml-2 bottom-0 w-72 p-3.5 rounded-2xl bg-[#0D3B3E]/95 backdrop-blur-xl border border-white/20 shadow-2xl z-50 flex flex-col gap-2.5 text-white animate-in fade-in zoom-in-95 duration-150"
                >
                  <div className="flex items-center justify-between border-b border-white/15 pb-2">
                    <span className="text-xs font-bold font-headline flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-sm text-secondary" aria-hidden="true">stethoscope</span>
                      Clinicians on Duty
                    </span>
                    <span className="text-[11px] font-mono text-teal-200 font-semibold">
                      {onlineDoctors} online of {totalDoctors}
                    </span>
                  </div>

                  <div className="flex flex-col gap-1.5 max-h-60 overflow-y-auto pr-1">
                    {doctorsList.length === 0 ? (
                      <p className="text-xs text-teal-200/70 py-2 text-center italic">No doctors scheduled on duty.</p>
                    ) : (
                      doctorsList.map((doc: any) => (
                        <div
                          key={doc._id}
                          className="flex items-center justify-between p-2 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 transition-colors"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                                doc.isOnline ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]' : 'bg-slate-400/60'
                              }`}
                              title={doc.isOnline ? 'Online' : 'Offline'}
                              aria-label={doc.isOnline ? 'Online' : 'Offline'}
                            />
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-white truncate">{doc.name}</p>
                              <p className="text-[10px] text-teal-200/80 truncate">
                                {doc.specialty} • {doc.clinicRoom || 'Room 101'}
                              </p>
                            </div>
                          </div>
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${
                              doc.isOnline ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-white/10 text-white/60'
                            }`}
                          >
                            {doc.isOnline ? 'Online' : 'Offline'}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Pinned Bottom Area: Reports + User Card */}
        <div className="shrink-0 border-t border-white/10 bg-black/10">
          {/* Pinned Nav Items (e.g. Reports) */}
          {navConfig.pinnedItems && navConfig.pinnedItems.length > 0 && (
            <div className={`pt-2 ${isCollapsed ? 'px-2 flex flex-col items-center' : 'px-3'}`}>
              {navConfig.pinnedItems.map((item) => renderNavItem(item, isCollapsed))}
            </div>
          )}

          {/* User Card with Clear Sign Out */}
          <div className={isCollapsed ? 'p-2 flex flex-col items-center gap-2' : 'p-3'}>
            {isCollapsed ? (
              <>
                <div title={`${user.name} (${user.role})`}>
                  <Avatar name={user.name} size="sm" />
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  title="Sign out"
                  aria-label="Sign out"
                  className="p-2 rounded-xl text-teal-200 hover:text-white hover:bg-white/10 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]">logout</span>
                </button>
              </>
            ) : (
              <div className="p-2.5 rounded-2xl bg-white/5 border border-white/10 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.1)] flex items-center justify-between gap-2.5">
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
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleLogout}
                  title="Sign out"
                  aria-label="Sign out"
                  className="!px-2.5 !py-1 text-xs text-teal-200 hover:text-white hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-secondary shrink-0"
                >
                  <span className="material-symbols-outlined text-[16px] mr-1" aria-hidden="true">logout</span>
                  <span>Sign out</span>
                </Button>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* ========================================================
          MOBILE DRAWER (Slide-out menu for small viewports)
          ======================================================== */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm transition-opacity"
            onClick={() => setMobileDrawerOpen(false)}
            aria-hidden="true"
          />

          {/* Drawer Content */}
          <div
            data-testid="mobile-drawer"
            className="relative w-72 max-w-[85vw] bg-primary/95 backdrop-blur-[16px] text-white flex flex-col h-full z-10 shadow-2xl border-r border-white/10"
          >
            {/* Header */}
            <div className="h-16 flex items-center justify-between px-5 border-b border-white/10 shrink-0">
              <Link
                to="/"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="MedConsults home"
                className="flex items-center gap-2.5"
              >
                <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-secondary to-primary-fixed flex items-center justify-center font-bold text-sm text-primary">
                  MC
                </div>
                <span className="font-headline font-bold text-white text-sm">
                  {navConfig.title}
                </span>
              </Link>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                className="text-teal-200 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition-colors"
                aria-label="Close menu"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            {/* Scrollable Sections */}
            <div className="flex-1 overflow-y-auto overflow-x-hidden flex flex-col scrollbar-thin scrollbar-thumb-white/10">
              {renderNavSections(false, () => setMobileDrawerOpen(false))}

              <div className="flex-1 min-h-4" />

              {/* Clinic now in mobile drawer */}
              {navConfig.hasClinicNow && (
                <div className="mx-3 my-2 p-3 rounded-2xl bg-white/5 border border-white/10 flex flex-col gap-2">
                  <div className="flex items-center justify-between text-[10px] font-bold text-teal-200/70 uppercase tracking-wider px-1">
                    <span>Clinic Now</span>
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  </div>
                  <div className="flex flex-col gap-1 text-xs">
                    <Link
                      to="/staff"
                      onClick={() => setMobileDrawerOpen(false)}
                      className="flex items-center justify-between px-2 py-1 rounded-lg text-teal-100 hover:text-white hover:bg-white/10"
                    >
                      <span>Doctors online</span>
                      <span className="font-mono font-bold text-white">{onlineDoctors}/{totalDoctors}</span>
                    </Link>
                    <Link
                      to="/staff/appointments"
                      onClick={() => setMobileDrawerOpen(false)}
                      className="flex items-center justify-between px-2 py-1 rounded-lg text-teal-100 hover:text-white hover:bg-white/10"
                    >
                      <span>Patients waiting</span>
                      <span className="font-mono font-bold text-white">{patientsWaiting}</span>
                    </Link>
                    <Link
                      to="/staff/tasks"
                      onClick={() => setMobileDrawerOpen(false)}
                      className="flex items-center justify-between px-2 py-1 rounded-lg text-teal-100 hover:text-white hover:bg-white/10"
                    >
                      <span>Tasks due today</span>
                      <span className="font-mono font-bold text-white">{tasksDueToday}</span>
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Pinned Reports & User Card in Mobile Drawer */}
            <div className="shrink-0 border-t border-white/10 bg-black/10">
              {navConfig.pinnedItems && navConfig.pinnedItems.length > 0 && (
                <div className="px-3 pt-2">
                  {navConfig.pinnedItems.map((item) =>
                    renderNavItem(item, false, () => setMobileDrawerOpen(false))
                  )}
                </div>
              )}

              <div className="p-3">
                <div className="p-2.5 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <Avatar name={user.name} size="sm" />
                    <div className="flex flex-col min-w-0">
                      <span className="text-xs font-semibold text-white truncate">
                        {user.name}
                      </span>
                      <span className="text-[10px] text-teal-200/80 capitalize truncate">
                        {user.role}
                      </span>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleLogout}
                    className="!px-2.5 !py-1 text-xs text-teal-200 hover:text-white hover:bg-white/10 shrink-0"
                  >
                    <span className="material-symbols-outlined text-[16px] mr-1">logout</span>
                    <span>Sign out</span>
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          MAIN CONTENT VIEWPORT & CALM TOP BAR
          ======================================================== */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar (Calm & Minimal - No duplicate bell, user chip, or sign out) */}
        <header
          data-testid="portal-topbar"
          className="h-16 bg-white/80 backdrop-blur-md border-b border-teal-100/60 px-6 xl:px-8 flex items-center justify-between sticky top-0 z-30 shadow-xs"
        >
          <div className="flex items-center gap-3">
            {/* Mobile Hamburger Menu Toggle */}
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className="lg:hidden p-2 rounded-xl text-on-surface hover:bg-surface-container-high transition-colors focus-visible:ring-2 focus-visible:ring-secondary outline-none cursor-pointer"
              aria-label="Open navigation menu"
            >
              <span className="material-symbols-outlined text-[22px]">menu</span>
            </button>

            {/* Page Title / Location Indicator */}
            <div className="flex items-center gap-2">
              <h1 className="font-headline text-base sm:text-lg font-bold text-on-surface tracking-tight">
                {pageTitle}
              </h1>
            </div>
          </div>

          {/* Right: Clinic Name with NO "Live" wording */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-on-surface-variant tracking-wide">
              Bandra West Clinic
            </span>
          </div>
        </header>

        {/* Content Viewport with strict spacing tokens: 24px (32px from 1280px up), 24px gap */}
        <main className="flex-1 p-6 xl:p-8 max-w-7xl mx-auto w-full">
          <RouteErrorBoundary locationKey={location.pathname}>
            <Outlet />
          </RouteErrorBoundary>
        </main>
      </div>
    </div>
  );
}
