import { useState, useEffect, useRef, Fragment } from 'react';
import { createPortal } from 'react-dom';
import { NavLink, Outlet, useLocation, useNavigate, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../auth/AuthContext';
import { Avatar } from '../components/ui/Avatar';
import { Icon } from '../components/ui/Icon';
import { StatusChip } from '../components/ui/StatusChip';
import { NotificationBell } from '../components/notifications/NotificationBell';
import { RouteErrorBoundary } from '../components/RouteErrorBoundary';
import { DoctorApprovalGate } from '../pages/doctor/DoctorApprovalGate';
import { api } from '../lib/api';
import { usePublicSettings } from '../lib/usePublicSettings';
import { useRealtime } from '../lib/useRealtime';
import type {
  UserRole,
  ApiSuccessResponse,
  DoctorPublic,
  DoctorProfile,
  TodayQueueData,
  AppointmentsSummaryData,
  TaskItem,
} from '../types';

export interface NavItemConfig {
  label: string;
  path: string;
  icon: string;
  isNotification?: boolean;
  badgeCount?: number;
  /** Live badge source resolved by the layout (e.g. pending doctor approvals). */
  badgeKey?: 'pendingApprovals';
}

export interface NavSectionConfig {
  label?: string;
  items: NavItemConfig[];
}

export interface RolePortalConfig {
  title: string;
  hasClinicNow?: boolean;
  clinicNowCollapsedByDefault?: boolean;
  hasMyStatus?: boolean;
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
          { label: 'Doctors', path: '/staff/doctors', icon: 'stethoscope' },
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
    title: 'Doctor',
    hasClinicNow: false,
    hasMyStatus: true,
    sections: [
      {
        label: 'WORKSPACE',
        items: [
          { label: 'Overview', path: '/doctor', icon: 'space_dashboard' },
          { label: 'Calendar', path: '/doctor/calendar', icon: 'calendar_month' },
          { label: 'Availability', path: '/doctor/availability', icon: 'schedule' },
          { label: 'Tasks', path: '/doctor/tasks', icon: 'task_alt' },
        ],
      },
      {
        label: 'PEOPLE',
        items: [
          { label: 'Patients', path: '/doctor/patients', icon: 'group' },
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
    title: 'Admin',
    hasClinicNow: true,
    clinicNowCollapsedByDefault: true,
    sections: [
      {
        label: 'WORKSPACE',
        items: [
          { label: 'Overview', path: '/admin', icon: 'space_dashboard' },
          { label: 'Doctor approvals', path: '/admin/approvals', icon: 'verified_user', badgeKey: 'pendingApprovals' },
          { label: 'Appointments', path: '/admin/appointments', icon: 'calendar_month' },
        ],
      },
      {
        label: 'PEOPLE',
        items: [
          { label: 'Doctors', path: '/admin/doctors', icon: 'stethoscope' },
          { label: 'Users', path: '/admin/users', icon: 'manage_accounts' },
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
      { label: 'Reports', path: '/admin/reports', icon: 'bar_chart' },
      { label: 'Settings', path: '/admin/settings', icon: 'settings' },
      { label: 'Audit log', path: '/admin/audit-log', icon: 'history' },
    ],
  },
};

/** Clinic now card links per portal: doctors online, patients waiting, and a role-specific third metric. */
interface ClinicNowLinks {
  doctors: string;
  waiting: string;
  third: { to: string; icon: string; label: string };
}

const CLINIC_NOW_LINKS: Partial<Record<UserRole, ClinicNowLinks>> = {
  staff: {
    doctors: '/staff/doctors',
    waiting: '/staff/appointments',
    third: { to: '/staff/tasks', icon: 'assignment', label: 'Tasks due today' },
  },
  admin: {
    doctors: '/admin/doctors',
    waiting: '/admin/appointments',
    third: { to: '/admin/approvals', icon: 'verified_user', label: 'Pending approvals' },
  },
};

interface BreadcrumbItem {
  label: string;
  href?: string;
}

function getPortalBreadcrumbs(pathname: string, role: string): { breadcrumbs: BreadcrumbItem[]; isSubPage: boolean } {
  const roleName = role ? role.charAt(0).toUpperCase() + role.slice(1) : 'Staff';
  const roleBase = role === 'staff' ? '/staff' : `/${role}`;
  const baseCrumb: BreadcrumbItem = { label: roleName, href: roleBase };

  // Sub-pages (sub-navigation under main tabs)
  if (pathname.startsWith('/staff/patients/') && pathname !== '/staff/patients') {
    return {
      isSubPage: true,
      breadcrumbs: [
        baseCrumb,
        { label: 'Patients', href: '/staff/patients' },
        { label: 'Patient 360' },
      ],
    };
  }

  // Top level pages (not sub-pages -> no back arrow)
  if (pathname === '/staff') return { isSubPage: false, breadcrumbs: [baseCrumb, { label: 'Overview' }] };
  if (pathname === '/staff/appointments') return { isSubPage: false, breadcrumbs: [baseCrumb, { label: 'Appointments' }] };
  if (pathname === '/staff/leads') return { isSubPage: false, breadcrumbs: [baseCrumb, { label: 'Leads' }] };
  if (pathname === '/staff/patients') return { isSubPage: false, breadcrumbs: [baseCrumb, { label: 'Patients' }] };
  if (pathname === '/staff/doctors') return { isSubPage: false, breadcrumbs: [baseCrumb, { label: 'Doctors' }] };
  if (pathname === '/staff/tasks') return { isSubPage: false, breadcrumbs: [baseCrumb, { label: 'Tasks' }] };
  if (pathname === '/staff/reports') return { isSubPage: false, breadcrumbs: [baseCrumb, { label: 'Reports' }] };
  if (pathname.startsWith('/notifications')) return { isSubPage: false, breadcrumbs: [baseCrumb, { label: 'Notifications' }] };

  // Patient portal
  if (pathname === '/patient') return { isSubPage: false, breadcrumbs: [baseCrumb, { label: 'Overview' }] };
  if (pathname === '/patient/appointments') return { isSubPage: false, breadcrumbs: [baseCrumb, { label: 'Appointments' }] };
  if (pathname === '/patient/opd-passes' || pathname === '/patient/passes') return { isSubPage: false, breadcrumbs: [baseCrumb, { label: 'Passes' }] };
  if (pathname === '/patient/notes') return { isSubPage: false, breadcrumbs: [baseCrumb, { label: 'Notes' }] };
  if (pathname === '/patient/profile') return { isSubPage: false, breadcrumbs: [baseCrumb, { label: 'Profile' }] };

  // Doctor portal
  if (pathname === '/doctor') return { isSubPage: false, breadcrumbs: [baseCrumb, { label: 'Overview' }] };
  if (pathname === '/doctor/calendar') return { isSubPage: false, breadcrumbs: [baseCrumb, { label: 'Calendar' }] };
  if (pathname === '/doctor/availability') return { isSubPage: false, breadcrumbs: [baseCrumb, { label: 'Availability' }] };
  if (pathname === '/doctor/tasks') return { isSubPage: false, breadcrumbs: [baseCrumb, { label: 'Tasks' }] };
  if (pathname === '/doctor/patients') return { isSubPage: false, breadcrumbs: [baseCrumb, { label: 'Patients' }] };
  if (pathname === '/doctor/notes') return { isSubPage: false, breadcrumbs: [baseCrumb, { label: 'Notes' }] };
  if (pathname === '/doctor/profile') return { isSubPage: false, breadcrumbs: [baseCrumb, { label: 'Profile' }] };

  // Admin portal
  if (pathname === '/admin') return { isSubPage: false, breadcrumbs: [baseCrumb, { label: 'Overview' }] };
  if (pathname === '/admin/approvals') return { isSubPage: false, breadcrumbs: [baseCrumb, { label: 'Doctor approvals' }] };
  if (pathname === '/admin/audit-log') return { isSubPage: false, breadcrumbs: [baseCrumb, { label: 'Audit log' }] };
  if (pathname === '/admin/doctors') return { isSubPage: false, breadcrumbs: [baseCrumb, { label: 'Doctors' }] };
  if (pathname === '/admin/users') return { isSubPage: false, breadcrumbs: [baseCrumb, { label: 'Users' }] };
  if (pathname === '/admin/appointments') return { isSubPage: false, breadcrumbs: [baseCrumb, { label: 'Appointments' }] };
  if (pathname === '/admin/reports') return { isSubPage: false, breadcrumbs: [baseCrumb, { label: 'Reports' }] };
  if (pathname === '/admin/settings') return { isSubPage: false, breadcrumbs: [baseCrumb, { label: 'Settings' }] };

  return { isSubPage: false, breadcrumbs: [baseCrumb, { label: 'Overview' }] };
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
  const [prevPathname, setPrevPathname] = useState(location.pathname);
  if (location.pathname !== prevPathname) {
    setPrevPathname(location.pathname);
    if (mobileDrawerOpen) setMobileDrawerOpen(false);
  }

  // Live queries for "Clinic now" glass card (staff and admin)
  const { data: publicSettings } = usePublicSettings();
  const { isConnected: isRealtimeConnected, connectionStatus } = useRealtime();
  const isStaff = user?.role === 'staff';
  const isAdmin = user?.role === 'admin';
  const hasClinicNowData = isStaff || isAdmin;
  const [doctorsPopoverOpen, setDoctorsPopoverOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);
  const popoverTriggerRef = useRef<HTMLButtonElement>(null);

  // Collapsible dropdown menu sections state (all expanded by default)
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    WORKSPACE: true,
    PEOPLE: true,
    INBOX: true,
    'CLINIC NOW': !(user && ROLE_NAV_CONFIG[user.role]?.clinicNowCollapsedByDefault),
  });

  const toggleSection = (label: string) => {
    setOpenSections((prev) => ({
      ...prev,
      [label]: prev[label] === undefined ? false : !prev[label],
    }));
  };

  const [popoverCoords, setPopoverCoords] = useState<{ left: number; bottom: number }>({
    left: 276,
    bottom: 80,
  });

  const updatePopoverPosition = () => {
    if (popoverTriggerRef.current) {
      const rect = popoverTriggerRef.current.getBoundingClientRect();
      const popoverWidth = 288;
      const margin = 12;

      let left = rect.right + margin;
      if (typeof window !== 'undefined' && left + popoverWidth > window.innerWidth) {
        left = Math.max(margin, window.innerWidth - popoverWidth - margin);
      }

      const windowH = typeof window !== 'undefined' ? window.innerHeight : 768;
      let bottom = windowH - rect.bottom;
      if (bottom < margin) {
        bottom = margin;
      }
      const maxBottom = Math.max(margin, windowH - 320);
      if (bottom > maxBottom) {
        bottom = maxBottom;
      }

      setPopoverCoords({ left, bottom });
    }
  };

  useEffect(() => {
    if (!doctorsPopoverOpen) return;
    updatePopoverPosition();
    window.addEventListener('resize', updatePopoverPosition);
    window.addEventListener('scroll', updatePopoverPosition, true);
    return () => {
      window.removeEventListener('resize', updatePopoverPosition);
      window.removeEventListener('scroll', updatePopoverPosition, true);
    };
  }, [doctorsPopoverOpen]);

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

  const { data: doctors = [] } = useQuery({
    queryKey: ['doctors', 'clinic-now'],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<{ doctors: DoctorPublic[] }>>('/doctors');
      return res.data.data.doctors || [];
    },
    refetchInterval: isRealtimeConnected ? false : 4000,
    enabled: hasClinicNowData,
  });

  const { data: apptSummary } = useQuery({
    queryKey: ['appointments-summary', 'clinic-now'],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<AppointmentsSummaryData>>('/appointments/summary');
      return res.data.data;
    },
    refetchInterval: isRealtimeConnected ? false : 30000,
    enabled: hasClinicNowData,
  });

  // Admin: pending doctor approvals for the sidebar badge and Clinic now card
  const { data: pendingApprovals = [] } = useQuery({
    queryKey: ['admin-pending-doctors'],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<{ doctors: unknown[] }>>('/doctors/admin/pending');
      return res.data.data.doctors || [];
    },
    refetchInterval: 60000,
    enabled: isAdmin,
  });
  const pendingApprovalsCount = pendingApprovals.length;

  const { data: tasksData } = useQuery({
    queryKey: ['tasks-due-today', 'clinic-now'],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<{ pagination?: { total?: number }; total?: number; tasks?: TaskItem[] }>>(
        '/tasks?tab=today'
      );
      return res.data.data;
    },
    refetchInterval: isRealtimeConnected ? false : 30000,
    enabled: isStaff,
  });

  // Doctor queries and status management
  const isDoctor = user?.role === 'doctor';
  const queryClient = useQueryClient();

  const { data: doctorProfile } = useQuery({
    queryKey: ['doctor-me'],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<DoctorProfile | { doctor: DoctorProfile }>>('/doctors/me');
      const payload = res.data.data;
      return 'doctor' in payload ? payload.doctor : payload;
    },
    enabled: isDoctor,
  });

  const toggleOnlineMutation = useMutation({
    mutationFn: async (nextOnline: boolean) => {
      const res = await api.patch<ApiSuccessResponse<{ isOnline: boolean }>>('/doctors/me/online', {
        isOnline: nextOnline,
      });
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['doctor-me'] });
      queryClient.invalidateQueries({ queryKey: ['queue-today'] });
      queryClient.invalidateQueries({ queryKey: ['doctors'] });
      queryClient.invalidateQueries({ queryKey: ['doctors-directory'] });
    },
  });

  const { data: doctorQueueData } = useQuery({
    queryKey: ['queue-today', 'doctor-sidebar'],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<TodayQueueData>>('/queue/today');
      return res.data.data;
    },
    enabled: isDoctor,
    refetchInterval: () => (typeof document !== 'undefined' && document.visibilityState === 'visible' ? 15000 : false),
  });

  // Heartbeat every 60s while visible and doctor is online
  useEffect(() => {
    if (!isDoctor || !doctorProfile?.isOnline) return;

    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        api.post('/doctors/me/heartbeat').catch(() => {});
      }
    }, 60000);

    return () => clearInterval(interval);
  }, [isDoctor, doctorProfile?.isOnline]);

  const queueWaiting = doctorQueueData?.counts?.waiting ?? 0;
  const queueInConsult = doctorQueueData?.counts?.inConsultation ?? 0;
  const queueDone = doctorQueueData?.counts?.done ?? 0;

  if (!user) return null;

  const currentRole = user.role;
  const navConfig = ROLE_NAV_CONFIG[currentRole] || ROLE_NAV_CONFIG.staff;
  const { breadcrumbs } = getPortalBreadcrumbs(location.pathname, user.role);

  // Doctors on duty: only count online doctors among those scheduled on duty
  const summaryDoctors = apptSummary?.doctors;
  const onlineDoctors = summaryDoctors ? summaryDoctors.online : doctors.filter((d) => d.isOnline).length;
  const totalDoctors = summaryDoctors ? summaryDoctors.total : Math.min(doctors.length, 4);
  const doctorsList = summaryDoctors?.list || doctors.slice(0, 4);

  const patientsWaiting = apptSummary?.counts?.checked_in ?? 0;
  const tasksDueToday = tasksData?.pagination?.total ?? tasksData?.total ?? tasksData?.tasks?.length ?? 0;

  const clinicNowLinks = CLINIC_NOW_LINKS[currentRole] || CLINIC_NOW_LINKS.staff!;
  const clinicNowThirdValue = isAdmin ? pendingApprovalsCount : tasksDueToday;
  const clinicNowSummary = `Clinic now: ${onlineDoctors}/${totalDoctors} doctors online, ${patientsWaiting} waiting, ${clinicNowThirdValue} ${clinicNowLinks.third.label.toLowerCase()}`;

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

    const badgeCount = item.badgeKey === 'pendingApprovals' ? pendingApprovalsCount : item.badgeCount;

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
            collapsed ? 'justify-center p-2.5' : 'gap-3 px-3.5 py-2'
          } rounded-xl font-medium text-sm transition-all outline-none focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-offset-1 focus-visible:ring-offset-surface-container relative ${
            isActive
              ? 'bg-white/90 text-primary font-semibold border border-teal-200/70 shadow-sm'
              : 'text-on-surface hover:text-primary hover:bg-teal-100/40'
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
            <span
              className={`material-symbols-outlined text-[16px] shrink-0 ${
                isActive ? 'text-primary' : 'text-secondary'
              }`}
              aria-hidden="true"
            >
              {item.icon}
            </span>
            {!collapsed && (
              <div className="flex items-center justify-between flex-1 min-w-0">
                <span className="truncate text-sm font-medium">{item.label}</span>
                {Boolean(badgeCount && badgeCount > 0) && (
                  <span
                    data-testid={`${item.label.toLowerCase().replace(/\s+/g, '-')}-badge`}
                    className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-secondary text-white shrink-0"
                  >
                    {badgeCount}
                  </span>
                )}
              </div>
            )}
            {collapsed && Boolean(badgeCount && badgeCount > 0) && (
              <span
                data-testid={`${item.label.toLowerCase().replace(/\s+/g, '-')}-badge-dot`}
                className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-secondary"
                aria-hidden="true"
              />
            )}
          </>
        )}
      </NavLink>
    );
  };

  // Navigation Sections Renderer with collapsible dropdowns (Inbox is strictly non-collapsible)
  const renderNavSections = (collapsed: boolean, onItemClick?: () => void) => (
    <div className="flex flex-col gap-3 px-3 py-2">
      {navConfig.sections.map((section, idx) => {
        const sectionKey = section.label || String(idx);
        const isInbox = section.label === 'INBOX';
        const isOpen = isInbox || openSections[sectionKey] !== false;

        return (
          <div key={sectionKey} className="flex flex-col gap-1">
            {section.label && !collapsed && (
              isInbox ? (
                <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant select-none">
                  {section.label}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => toggleSection(sectionKey)}
                  aria-expanded={isOpen}
                  aria-label={`Toggle ${section.label} section`}
                  className="w-full flex items-center justify-between px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant hover:text-primary transition-colors rounded-lg group select-none cursor-pointer"
                >
                  <span>{section.label}</span>
                  <span
                    className={`material-symbols-outlined text-[14px] text-on-surface-variant group-hover:text-primary transition-transform duration-200 ${
                      isOpen ? 'rotate-180' : 'rotate-0'
                    }`}
                    aria-hidden="true"
                  >
                    expand_more
                  </span>
                </button>
              )
            )}
            {(collapsed || isOpen) && (
              <div className="flex flex-col gap-1">
                {section.items.map((item) => renderNavItem(item, collapsed, onItemClick))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="min-h-screen flex bg-surface-container-low font-sans text-on-surface relative overflow-x-hidden [scrollbar-gutter:stable]">
      {/* Subtle soft mint-teal ambient gradient blobs/glows behind the sidebar layer */}
      <div className="fixed top-0 left-0 w-80 h-96 bg-teal-300/25 rounded-full blur-3xl pointer-events-none -z-10" />
      <div className="fixed top-1/3 left-6 w-72 h-80 bg-secondary/15 rounded-full blur-3xl pointer-events-none -z-10" />
      <div className="fixed bottom-0 left-0 w-88 h-96 bg-teal-200/20 rounded-full blur-3xl pointer-events-none -z-10" />

      {/* ========================================================
          DESKTOP LIGHT-MINT FROSTED GLASS SIDEBAR
          Width: 264px expanded, 72px collapsed.
          Frosted light-mint glass panel with backdrop blur,
          semi-translucent border, and soft elevated shadow.
          ======================================================== */}
      <aside
        data-testid="portal-sidebar"
        className={`hidden lg:flex flex-col shrink-0 sticky top-0 h-screen select-none z-40 transition-all duration-300 ease-in-out border-r border-white/70 shadow-clinical-card bg-surface-container/60 backdrop-blur-xl text-on-surface ${
          isCollapsed ? 'w-[72px]' : 'w-[264px]'
        }`}
      >
        {/* Brand Header */}
        <div
          className={`h-20 flex items-center border-b border-teal-200/50 shrink-0 ${
            isCollapsed ? 'flex-col justify-center gap-1 px-2' : 'justify-between px-5'
          }`}
        >
          <Link
            to="/"
            aria-label="MedConsults home"
            title="MedConsults home"
            className="flex items-center gap-3 p-1 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-offset-2 focus-visible:ring-offset-surface-container transition-all group min-w-0"
          >
            {isCollapsed ? (
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-secondary to-primary flex items-center justify-center text-white font-headline font-bold text-base shadow-sm shrink-0">
                MC
              </div>
            ) : (
              <div className="flex flex-col items-start min-w-0">
                <img
                  src="/logo.png"
                  alt="MedConsults"
                  className="h-5 w-auto object-contain"
                />
                <span className="sr-only">MedConsults</span>
                <span className="text-[10px] font-semibold text-on-surface-variant uppercase tracking-wider mt-1 truncate">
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
            className="p-1.5 rounded-lg text-on-surface-variant hover:text-primary hover:bg-teal-100/50 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px] text-secondary">
              {isCollapsed ? 'chevron_right' : 'chevron_left'}
            </span>
          </button>
        </div>

        {/* Scrollable Navigation Area */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden flex flex-col [scrollbar-width:thin] [scrollbar-color:var(--color-outline-variant)_transparent]">
          {/* Main Sections */}
          {renderNavSections(isCollapsed)}

          {/* Flexible Spacer */}
          <div className="flex-1" />

          {/* "Clinic Now" Compact Glass Card */}
          {navConfig.hasClinicNow && (
            <div className="mt-auto mb-2 relative">
              {isCollapsed ? (
                <div
                  className="flex justify-center px-2 py-1"
                  title={clinicNowSummary}
                >
                  <Link
                    to={clinicNowLinks.doctors}
                    className="p-2.5 rounded-xl bg-white/60 border border-teal-200/50 text-on-surface hover:bg-white hover:shadow-xs transition-colors flex items-center justify-center relative focus-visible:ring-2 focus-visible:ring-secondary outline-none"
                    aria-label={clinicNowSummary}
                    title={`Clinicians: ${onlineDoctors}/${totalDoctors} online`}
                  >
                    <span className="material-symbols-outlined text-[16px] text-secondary" aria-hidden="true">monitoring</span>
                    {onlineDoctors > 0 && (
                      <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-500 border border-white animate-pulse" />
                    )}
                  </Link>
                </div>
              ) : (
                <div
                  data-testid="clinic-now-card"
                  className="mx-3 p-3 rounded-xl bg-white/55 border border-teal-200/50 shadow-xs backdrop-blur-sm flex flex-col gap-2"
                >
                  <button
                    type="button"
                    onClick={() => toggleSection('CLINIC NOW')}
                    aria-expanded={openSections['CLINIC NOW'] !== false}
                    aria-label="Toggle Clinic Now section"
                    className="w-full flex items-center justify-between px-1 text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider hover:text-primary transition-colors group cursor-pointer select-none"
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Clinic Now</span>
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" aria-hidden="true" />
                    </div>
                    <span
                      className={`material-symbols-outlined text-[14px] text-on-surface-variant group-hover:text-primary transition-transform duration-200 ${
                        openSections['CLINIC NOW'] !== false ? 'rotate-180' : 'rotate-0'
                      }`}
                      aria-hidden="true"
                    >
                      expand_more
                    </span>
                  </button>
                  {openSections['CLINIC NOW'] !== false && (
                    <div className="flex flex-col gap-1">
                      <button
                        type="button"
                        ref={popoverTriggerRef}
                        data-testid="doctors-online-trigger"
                        onClick={() => {
                          updatePopoverPosition();
                          setDoctorsPopoverOpen((v) => !v);
                        }}
                        aria-expanded={doctorsPopoverOpen}
                        aria-haspopup="dialog"
                        className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-on-surface hover:bg-teal-100/40 transition-colors group focus-visible:ring-2 focus-visible:ring-secondary outline-none cursor-pointer text-left"
                      >
                        <span className="flex items-center gap-2 text-xs font-medium">
                          <span className="material-symbols-outlined text-[15px] text-secondary group-hover:scale-110 transition-transform" aria-hidden="true">
                            stethoscope
                          </span>
                          Doctors online
                        </span>
                        <span className="font-mono font-bold text-xs text-primary">
                          {onlineDoctors}/{totalDoctors}
                        </span>
                      </button>
                      <Link
                        to={clinicNowLinks.waiting}
                        className="flex items-center justify-between px-2.5 py-1.5 rounded-lg text-on-surface hover:bg-teal-100/40 transition-colors group focus-visible:ring-2 focus-visible:ring-secondary outline-none"
                      >
                        <span className="flex items-center gap-2 text-xs font-medium">
                          <span className="material-symbols-outlined text-[15px] text-secondary group-hover:scale-110 transition-transform" aria-hidden="true">
                            hourglass_top
                          </span>
                          Patients waiting
                        </span>
                        <span className="font-mono font-bold text-xs text-primary">
                          {patientsWaiting}
                        </span>
                      </Link>
                      <Link
                        to={clinicNowLinks.third.to}
                        className="flex items-center justify-between px-2.5 py-1.5 rounded-lg text-on-surface hover:bg-teal-100/40 transition-colors group focus-visible:ring-2 focus-visible:ring-secondary outline-none"
                      >
                        <span className="flex items-center gap-2 text-xs font-medium">
                          <span className="material-symbols-outlined text-[15px] text-secondary group-hover:scale-110 transition-transform" aria-hidden="true">
                            {clinicNowLinks.third.icon}
                          </span>
                          {clinicNowLinks.third.label}
                        </span>
                        <span className="font-mono font-bold text-xs text-primary">
                          {clinicNowThirdValue}
                        </span>
                      </Link>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Doctor "My Status" Compact Glass Card */}
          {navConfig.hasMyStatus && (
            <div className="mt-auto mb-2 relative">
              {isCollapsed ? (
                <div
                  className="flex justify-center px-2 py-1"
                  title={`My status: ${doctorProfile?.isOnline ? 'Online' : 'Offline'} • ${queueWaiting} waiting, ${queueInConsult} in consultation, ${queueDone} done today`}
                >
                  <button
                    type="button"
                    onClick={() => toggleOnlineMutation.mutate(!doctorProfile?.isOnline)}
                    disabled={toggleOnlineMutation.isPending}
                    className={`p-2.5 rounded-xl border flex items-center justify-center relative focus-visible:ring-2 focus-visible:ring-secondary outline-none cursor-pointer transition-colors ${
                      doctorProfile?.isOnline
                        ? 'bg-emerald-50/80 border-emerald-300 text-emerald-700'
                        : 'bg-white/60 border-teal-200/50 text-on-surface-variant'
                    }`}
                    aria-label={`Toggle online status (currently ${doctorProfile?.isOnline ? 'Online' : 'Offline'})`}
                  >
                    <Icon name="stethoscope" size="sm" />
                    <span
                      className={`absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full border border-white ${
                        doctorProfile?.isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300'
                      }`}
                    />
                  </button>
                </div>
              ) : (
                <div
                  data-testid="doctor-status-card"
                  className="mx-3 p-3 rounded-xl bg-white/55 border border-teal-200/50 shadow-xs backdrop-blur-sm flex flex-col gap-2"
                >
                  {/* Row 1: Status header with Online/Offline toggle */}
                  <div className="flex items-center justify-between px-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          doctorProfile?.isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300'
                        }`}
                        aria-hidden="true"
                      />
                      <span className="text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider truncate">
                        My Status
                      </span>
                    </div>
                    <button
                      type="button"
                      data-testid="doctor-online-toggle"
                      onClick={() => toggleOnlineMutation.mutate(!doctorProfile?.isOnline)}
                      disabled={toggleOnlineMutation.isPending}
                      aria-label={`Toggle online status (currently ${doctorProfile?.isOnline ? 'Online' : 'Offline'})`}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold transition-all cursor-pointer ${
                        doctorProfile?.isOnline
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-300 hover:bg-emerald-200'
                          : 'bg-slate-100 text-on-surface-variant border border-slate-200 hover:bg-slate-200'
                      }`}
                    >
                      <span>{doctorProfile?.isOnline ? 'Online' : 'Offline'}</span>
                    </button>
                  </div>

                  {/* Row 2: Three compact metrics (Waiting, In Consultation, Done) */}
                  <div className="grid grid-cols-3 gap-1.5 pt-1 border-t border-teal-100/60 text-center">
                    <div className="flex flex-col items-center p-1 rounded-lg bg-teal-50/50">
                      <span className="text-[10px] text-on-surface-variant font-medium leading-none">Waiting</span>
                      <span className="font-mono font-bold text-xs text-primary mt-1 leading-none">
                        {queueWaiting}
                      </span>
                    </div>
                    <div className="flex flex-col items-center p-1 rounded-lg bg-teal-50/50">
                      <span className="text-[10px] text-on-surface-variant font-medium leading-none">In Consult</span>
                      <span className="font-mono font-bold text-xs text-primary mt-1 leading-none">
                        {queueInConsult}
                      </span>
                    </div>
                    <div className="flex flex-col items-center p-1 rounded-lg bg-teal-50/50">
                      <span className="text-[10px] text-on-surface-variant font-medium leading-none">Done</span>
                      <span className="font-mono font-bold text-xs text-primary mt-1 leading-none">
                        {queueDone}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Doctors Online Popover (Rendered via React Portal to avoid sidebar overflow clipping) */}
        {doctorsPopoverOpen &&
          typeof document !== 'undefined' &&
          createPortal(
            <div
              ref={popoverRef}
              role="dialog"
              aria-label="Clinicians on Duty"
              data-testid="clinicians-popover"
              style={{
                position: 'fixed',
                left: `${popoverCoords.left}px`,
                bottom: `${popoverCoords.bottom}px`,
                zIndex: 100,
              }}
              className="w-72 p-3.5 rounded-2xl bg-white/95 backdrop-blur-xl border border-teal-200/80 shadow-2xl flex flex-col gap-2.5 text-on-surface animate-in fade-in zoom-in-95 duration-150"
            >
              <div className="flex items-center justify-between border-b border-teal-100 pb-2">
                <span className="text-xs font-bold font-headline flex items-center gap-1.5 text-primary">
                  <span className="material-symbols-outlined text-sm text-secondary" aria-hidden="true">
                    stethoscope
                  </span>
                  Clinicians on Duty
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-mono text-on-surface-variant font-semibold">
                    {onlineDoctors} online of {totalDoctors}
                  </span>
                  <button
                    type="button"
                    onClick={() => setDoctorsPopoverOpen(false)}
                    className="p-1 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-teal-50 transition-colors cursor-pointer"
                    aria-label="Close clinicians list"
                    title="Close"
                  >
                    <span className="material-symbols-outlined text-[16px]">close</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-1.5 max-h-60 overflow-y-auto pr-1">
                {doctorsList.length === 0 ? (
                  <p className="text-xs text-on-surface-variant py-2 text-center italic">No doctors scheduled on duty.</p>
                ) : (
                  doctorsList.map((doc) => (
                    <div
                      key={doc._id}
                      className="flex items-center justify-between p-2 rounded-xl bg-teal-50/50 border border-teal-100 hover:bg-teal-50/90 transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                            doc.isOnline ? 'bg-emerald-500 shadow-clinical-glow' : 'bg-slate-300'
                          }`}
                          title={doc.isOnline ? 'Online' : 'Offline'}
                          aria-label={doc.isOnline ? 'Online' : 'Offline'}
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-on-surface truncate">{doc.name}</p>
                          <p className="text-[10px] text-on-surface-variant truncate">
                            {doc.specialty} • {doc.clinicRoom || 'Room 101'}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${
                          doc.isOnline
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-slate-100 text-on-surface-variant border border-slate-200'
                        }`}
                      >
                        {doc.isOnline ? 'Online' : 'Offline'}
                      </span>
                    </div>
                  ))
                )}
              </div>

              {/* Link to Full Clinicians Directory Page */}
              <Link
                to={clinicNowLinks.doctors}
                onClick={() => setDoctorsPopoverOpen(false)}
                className="mt-1 flex items-center justify-between px-3 py-2 rounded-xl bg-teal-50 border border-teal-200/80 text-xs font-semibold text-primary hover:bg-teal-100/60 transition-colors"
              >
                <span className="flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[15px] text-secondary">manage_accounts</span>
                  Full Specialists Directory
                </span>
                <span className="material-symbols-outlined text-[15px]">arrow_forward</span>
              </Link>
            </div>,
            document.body
          )}

        {/* Pinned Bottom Area: Reports + User Card */}
        <div className="shrink-0 border-t border-teal-200/50 bg-teal-50/30">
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
                  className="p-2 rounded-xl text-on-surface-variant hover:text-primary hover:bg-teal-100/50 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px] text-secondary">logout</span>
                </button>
              </>
            ) : (
              <div className="p-2.5 rounded-xl bg-white/55 border border-teal-200/50 shadow-xs flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Avatar name={user.name} size="md" />
                  <div className="flex flex-col min-w-0">
                    <span className="text-xs font-semibold text-on-surface truncate">
                      {user.name}
                    </span>
                    <span className="text-[11px] text-on-surface-variant truncate capitalize">
                      {user.role}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  title="Sign out"
                  aria-label="Sign out"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-on-surface-variant hover:text-primary hover:bg-teal-100/50 focus-visible:ring-2 focus-visible:ring-secondary shrink-0 transition-colors cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[14px] text-secondary" aria-hidden="true">logout</span>
                  <span>Sign out</span>
                </button>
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
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity"
            onClick={() => setMobileDrawerOpen(false)}
            aria-hidden="true"
          />

          {/* Drawer Content */}
          <div
            data-testid="mobile-drawer"
            className="relative w-72 max-w-[85vw] bg-surface-container/95 backdrop-blur-xl text-on-surface flex flex-col h-full z-10 shadow-2xl border-r border-white/70"
          >
            {/* Header */}
            <div className="h-16 flex items-center justify-between px-5 border-b border-teal-200/50 shrink-0">
              <Link
                to="/"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="MedConsults home"
                className="flex flex-col items-start"
              >
                <img
                  src="/logo.png"
                  alt="MedConsults"
                  className="h-5 w-auto object-contain"
                />
                <span className="text-[10px] font-semibold text-on-surface-variant uppercase tracking-wider mt-0.5">
                  {navConfig.title}
                </span>
              </Link>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                className="text-on-surface-variant hover:text-on-surface p-1.5 rounded-lg hover:bg-teal-100/50 transition-colors"
                aria-label="Close menu"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            {/* Scrollable Sections */}
            <div className="flex-1 overflow-y-auto overflow-x-hidden flex flex-col [scrollbar-width:thin] [scrollbar-color:var(--color-outline-variant)_transparent]">
              {renderNavSections(false, () => setMobileDrawerOpen(false))}

              <div className="flex-1 min-h-4" />

              {/* Clinic now in mobile drawer */}
              {navConfig.hasClinicNow && (
                <div className="mx-3 my-2 p-3 rounded-xl bg-white/55 border border-teal-200/50 shadow-xs flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => toggleSection('CLINIC NOW')}
                    aria-expanded={openSections['CLINIC NOW'] !== false}
                    aria-label="Toggle Clinic Now section"
                    className="w-full flex items-center justify-between px-1 text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider hover:text-primary transition-colors group cursor-pointer select-none"
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Clinic Now</span>
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" aria-hidden="true" />
                    </div>
                    <span
                      className={`material-symbols-outlined text-[14px] text-on-surface-variant group-hover:text-primary transition-transform duration-200 ${
                        openSections['CLINIC NOW'] !== false ? 'rotate-180' : 'rotate-0'
                      }`}
                      aria-hidden="true"
                    >
                      expand_more
                    </span>
                  </button>
                  {openSections['CLINIC NOW'] !== false && (
                    <div className="flex flex-col gap-1 text-xs">
                      <Link
                        to={clinicNowLinks.doctors}
                        onClick={() => setMobileDrawerOpen(false)}
                        className="flex items-center justify-between px-2 py-1.5 rounded-lg text-on-surface hover:bg-teal-100/40 transition-colors w-full font-medium"
                      >
                        <span className="flex items-center gap-1.5">
                          <span className="material-symbols-outlined text-[15px] text-secondary" aria-hidden="true">
                            stethoscope
                          </span>
                          Doctors online
                        </span>
                        <span className="font-mono font-bold text-primary">{onlineDoctors}/{totalDoctors}</span>
                      </Link>
                      <Link
                        to={clinicNowLinks.waiting}
                        onClick={() => setMobileDrawerOpen(false)}
                        className="flex items-center justify-between px-2 py-1 rounded-lg text-on-surface hover:bg-teal-100/40 transition-colors font-medium"
                      >
                        <span className="flex items-center gap-1.5">
                          <span className="material-symbols-outlined text-[15px] text-secondary" aria-hidden="true">
                            hourglass_top
                          </span>
                          Patients waiting
                        </span>
                        <span className="font-mono font-bold text-primary">{patientsWaiting}</span>
                      </Link>
                      <Link
                        to={clinicNowLinks.third.to}
                        onClick={() => setMobileDrawerOpen(false)}
                        className="flex items-center justify-between px-2 py-1 rounded-lg text-on-surface hover:bg-teal-100/40 transition-colors font-medium"
                      >
                        <span className="flex items-center gap-1.5">
                          <span className="material-symbols-outlined text-[15px] text-secondary" aria-hidden="true">
                            {clinicNowLinks.third.icon}
                          </span>
                          {clinicNowLinks.third.label}
                        </span>
                        <span className="font-mono font-bold text-primary">{clinicNowThirdValue}</span>
                      </Link>
                    </div>
                  )}
                </div>
              )}

              {/* Doctor "My Status" in mobile drawer */}
              {navConfig.hasMyStatus && (
                <div
                  data-testid="mobile-doctor-status-card"
                  className="mx-3 my-2 p-3 rounded-xl bg-white/55 border border-teal-200/50 shadow-xs flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between px-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          doctorProfile?.isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300'
                        }`}
                        aria-hidden="true"
                      />
                      <span className="text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider truncate">
                        My Status
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleOnlineMutation.mutate(!doctorProfile?.isOnline)}
                      disabled={toggleOnlineMutation.isPending}
                      aria-label={`Toggle online status (currently ${doctorProfile?.isOnline ? 'Online' : 'Offline'})`}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold transition-all cursor-pointer ${
                        doctorProfile?.isOnline
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-300 hover:bg-emerald-200'
                          : 'bg-slate-100 text-on-surface-variant border border-slate-200 hover:bg-slate-200'
                      }`}
                    >
                      <span>{doctorProfile?.isOnline ? 'Online' : 'Offline'}</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 pt-1 border-t border-teal-100/60 text-center">
                    <div className="flex flex-col items-center p-1 rounded-lg bg-teal-50/50">
                      <span className="text-[10px] text-on-surface-variant font-medium leading-none">Waiting</span>
                      <span className="font-mono font-bold text-xs text-primary mt-1 leading-none">
                        {queueWaiting}
                      </span>
                    </div>
                    <div className="flex flex-col items-center p-1 rounded-lg bg-teal-50/50">
                      <span className="text-[10px] text-on-surface-variant font-medium leading-none">In Consult</span>
                      <span className="font-mono font-bold text-xs text-primary mt-1 leading-none">
                        {queueInConsult}
                      </span>
                    </div>
                    <div className="flex flex-col items-center p-1 rounded-lg bg-teal-50/50">
                      <span className="text-[10px] text-on-surface-variant font-medium leading-none">Done</span>
                      <span className="font-mono font-bold text-xs text-primary mt-1 leading-none">
                        {queueDone}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Pinned Reports & User Card in Mobile Drawer */}
            <div className="shrink-0 border-t border-teal-200/50 bg-teal-50/40">
              {navConfig.pinnedItems && navConfig.pinnedItems.length > 0 && (
                <div className="px-3 pt-2">
                  {navConfig.pinnedItems.map((item) =>
                    renderNavItem(item, false, () => setMobileDrawerOpen(false))
                  )}
                </div>
              )}

              <div className="p-3">
                <div className="p-2.5 rounded-xl bg-white/60 border border-teal-200/50 flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <Avatar name={user.name} size="sm" />
                    <div className="flex flex-col min-w-0">
                      <span className="text-xs font-semibold text-on-surface truncate">
                        {user.name}
                      </span>
                      <span className="text-[10px] text-on-surface-variant capitalize truncate">
                        {user.role}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleLogout}
                    title="Sign out"
                    aria-label="Sign out"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-on-surface-variant hover:text-primary hover:bg-teal-100/50 shrink-0 transition-colors cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[14px] text-secondary" aria-hidden="true">logout</span>
                    <span>Sign out</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          MAIN CONTENT VIEWPORT & CALM TOP BAR
          ======================================================== */}
      <div className="flex-1 flex flex-col min-w-0 overflow-x-hidden [scrollbar-gutter:stable]">
        {/* Top Bar (Breadcrumbs and clinic name only - NO redundant page H1) */}
        <header
          data-testid="portal-topbar"
          className="h-16 bg-white/85 backdrop-blur-md border-b border-teal-100/80 px-6 xl:px-8 flex items-center justify-between sticky top-0 z-30 shadow-xs"
        >
          <div className="flex items-center gap-3">
            {/* Mobile Hamburger Menu Toggle */}
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className="lg:hidden p-2 rounded-xl text-on-surface hover:bg-teal-50 transition-colors focus-visible:ring-2 focus-visible:ring-secondary outline-none cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Icon name="menu" size="lg" className="text-secondary" />
            </button>

            {/* Back to previous screen button (falls back to Home when history is empty) */}
            <button
              type="button"
              onClick={() => {
                const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
                if (idx > 0) {
                  navigate(-1);
                } else {
                  navigate('/');
                }
              }}
              title="Go back to previous screen"
              aria-label="Go back to previous screen"
              className="p-1 text-secondary hover:text-primary transition-all cursor-pointer flex items-center justify-center -ml-1 hover:-translate-x-0.5 active:scale-90"
            >
              <Icon name="arrow_back" size="lg" />
            </button>

            {/* Breadcrumb Navigation */}
            <nav aria-label="Breadcrumbs" className="flex items-center gap-1.5 text-xs text-on-surface-variant">
              {breadcrumbs.map((crumb, idx) => (
                <Fragment key={crumb.label}>
                  {idx > 0 && <span className="text-teal-300 font-semibold" aria-hidden="true">/</span>}
                  {crumb.href && idx < breadcrumbs.length - 1 ? (
                    <Link
                      to={crumb.href}
                      className="hover:text-primary hover:underline transition-colors font-medium"
                    >
                      {crumb.label}
                    </Link>
                  ) : (
                    <span className="font-bold text-on-surface">{crumb.label}</span>
                  )}
                </Fragment>
              ))}
            </nav>
          </div>

          {/* Right: Demo chip + Reconnecting indicator + Clinic Name */}
          <div className="flex items-center gap-3">
            {user?.isDemo && (
              <StatusChip label="Demo" variant="info" size="sm" />
            )}
            {connectionStatus === 'reconnecting' && (
              <StatusChip label="Reconnecting" variant="warning" size="sm" pulse />
            )}
            <span className="text-xs font-semibold text-on-surface-variant tracking-wide">
              Bandra West Clinic
            </span>
          </div>
        </header>

        {(user?.isDemo || publicSettings?.demoEnabled) && (
          <div
            data-testid="demo-banner"
            role="status"
            className="bg-secondary-container/75 text-on-secondary-container border-b border-outline-variant/40 px-6 py-1.5 text-xs font-medium flex items-center justify-center gap-2"
          >
            <span className="font-bold">Demo mode</span>
            <span>Fictional clinic data only — password, email, and account deletion controls are disabled.</span>
          </div>
        )}

        {/* Content Viewport with strict spacing tokens: 24px (32px from 1280px up), 24px gap */}
        <main className="flex-1 p-6 xl:p-8 max-w-7xl mx-auto w-full min-w-0 overflow-x-hidden [scrollbar-gutter:stable]">
          <RouteErrorBoundary locationKey={location.pathname}>
            {isDoctor && doctorProfile && ['pending', 'blocked', 'rejected'].includes(doctorProfile.approvalStatus) && location.pathname !== '/doctor/profile' ? (
              <DoctorApprovalGate status={doctorProfile.approvalStatus}>
                <Outlet />
              </DoctorApprovalGate>
            ) : (
              <Outlet />
            )}
          </RouteErrorBoundary>
        </main>
      </div>
    </div>
  );
}
