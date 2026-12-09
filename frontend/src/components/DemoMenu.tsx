import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth, getDefaultRouteForRole } from '../auth/AuthContext';
import { useToast } from './ui/Toast';
import { Spinner } from './ui/Spinner';
import type { UserRole } from '../types';

interface DemoRoleOption {
  role: UserRole;
  label: string;
  badge: string;
  description: string;
  icon: string;
}

const DEMO_ROLES: DemoRoleOption[] = [
  {
    role: 'patient',
    label: 'Patient',
    badge: 'Aarav Sharma',
    description: 'Explore the patient portal & OPD passes',
    icon: 'personal_injury',
  },
  {
    role: 'doctor',
    label: 'Doctor',
    badge: 'Dr. Rajesh Kulkarni',
    description: 'Manage schedules & consultation queue',
    icon: 'stethoscope',
  },
  {
    role: 'staff',
    label: 'Reception Staff',
    badge: 'Pooja Sawant',
    description: 'Coordinate appointments, walk-ins & leads',
    icon: 'badge',
  },
  {
    role: 'admin',
    label: 'Administrator',
    badge: 'Admin User',
    description: 'System oversight, approvals & reports',
    icon: 'admin_panel_settings',
  },
];

interface DemoMenuProps {
  demoEnabled?: boolean;
  variant?: 'dropdown' | 'panel';
  className?: string;
  onSelectRole?: () => void;
}

export function DemoMenu({
  demoEnabled = false,
  variant = 'dropdown',
  className = '',
  onSelectRole,
}: DemoMenuProps) {
  const { demoLogin } = useAuth();
  const { success, error } = useToast();
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const [loadingRole, setLoadingRole] = useState<UserRole | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    if (!isOpen) return;

    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  if (!demoEnabled) {
    return null;
  }

  const handleSelectRole = async (role: UserRole) => {
    setLoadingRole(role);
    try {
      const user = await demoLogin(role);
      success('Demo Session Active', `Signed in as ${user.name} (${user.role}).`);
      setIsOpen(false);
      onSelectRole?.();
      navigate(getDefaultRouteForRole(user.role), { replace: true });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Could not initiate demo session.';
      error('Demo Sign In Failed', msg);
    } finally {
      setLoadingRole(null);
    }
  };

  if (variant === 'panel') {
    return (
      <div className={`flex flex-col gap-3 p-4 rounded-2xl bg-surface-container-low border border-outline-variant/30 ${className}`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-secondary animate-pulse" />
            <span className="font-headline text-xs font-bold uppercase tracking-wider text-secondary">
              Try a Demo Account
            </span>
          </div>
          <span className="text-[11px] text-on-surface-variant font-medium">One-click role access</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {DEMO_ROLES.map((opt) => (
            <button
              key={opt.role}
              type="button"
              disabled={loadingRole !== null}
              onClick={() => handleSelectRole(opt.role)}
              className="flex items-start gap-2.5 p-3 rounded-xl bg-surface-container-lowest border border-outline-variant/20 hover:border-secondary hover:shadow-sm text-left transition-all group disabled:opacity-60"
            >
              <div className="w-8 h-8 rounded-lg bg-surface-container flex items-center justify-center text-secondary group-hover:bg-secondary group-hover:text-on-secondary shrink-0 transition-colors">
                {loadingRole === opt.role ? (
                  <Spinner size="sm" color="current" />
                ) : (
                  <span className="material-symbols-outlined text-[18px]">{opt.icon}</span>
                )}
              </div>
              <div className="flex flex-col min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-xs text-on-surface group-hover:text-secondary transition-colors">
                    {opt.label}
                  </span>
                  <span className="text-[10px] text-on-surface-variant font-medium">
                    • {opt.badge}
                  </span>
                </div>
                <span className="text-[11px] text-on-surface-variant leading-tight truncate">
                  {opt.description}
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className={`relative inline-block ${className}`} ref={menuRef}>
      <button
        type="button"
        aria-expanded={isOpen}
        aria-haspopup="menu"
        onClick={() => setIsOpen((prev) => !prev)}
        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-teal-50/90 hover:bg-teal-100/90 border border-teal-200 text-primary text-xs font-bold tracking-tight transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary shadow-xs"
      >
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
        <span>Try a Demo</span>
        <span className="material-symbols-outlined text-[16px] transition-transform duration-200 text-secondary">
          {isOpen ? 'expand_less' : 'expand_more'}
        </span>
      </button>

      {isOpen && (
        <div
          role="menu"
          aria-label="Demo role selector"
          className="absolute right-0 mt-2 w-72 sm:w-80 rounded-2xl bg-surface-container-lowest shadow-clinical-elevated border border-outline-variant/30 py-2 z-50 animate-fadeIn text-on-surface"
        >
          <div className="px-4 py-2 border-b border-outline-variant/20">
            <div className="flex items-center justify-between">
              <span className="font-headline text-xs font-bold uppercase tracking-wider text-secondary">
                Demo Portals
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-surface-container text-on-surface-variant font-semibold">
                Fictional Data
              </span>
            </div>
            <p className="text-[11px] text-on-surface-variant mt-0.5">
              Select any role to test the platform workflows instantly.
            </p>
          </div>

          <div className="p-1 flex flex-col gap-0.5">
            {DEMO_ROLES.map((opt) => (
              <button
                key={opt.role}
                role="menuitem"
                type="button"
                disabled={loadingRole !== null}
                onClick={() => handleSelectRole(opt.role)}
                className="w-full flex items-start gap-3 px-3 py-2.5 rounded-xl hover:bg-surface-container-low text-left transition-colors group disabled:opacity-60"
              >
                <div className="w-8 h-8 rounded-lg bg-surface-container flex items-center justify-center text-secondary group-hover:bg-secondary group-hover:text-on-secondary shrink-0 transition-colors">
                  {loadingRole === opt.role ? (
                    <Spinner size="sm" color="current" />
                  ) : (
                    <span className="material-symbols-outlined text-[18px]">{opt.icon}</span>
                  )}
                </div>
                <div className="flex flex-col min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-xs text-on-surface group-hover:text-secondary transition-colors">
                      {opt.label}
                    </span>
                    <span className="text-[10px] text-on-surface-variant font-medium">
                      ({opt.badge})
                    </span>
                  </div>
                  <span className="text-[11px] text-on-surface-variant leading-snug">
                    {opt.description}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
