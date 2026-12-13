import { useState, useRef, useEffect } from 'react';
import { Link, Outlet, useNavigate } from 'react-router-dom';
import { useAuth, getDefaultRouteForRole } from '../auth/AuthContext';
import { usePublicSettings } from '../lib/usePublicSettings';
import { usePublicConfig } from '../lib/usePublicConfig';
import { DemoMenu } from '../components/DemoMenu';
import { Button } from '../components/ui/Button';
import { Avatar } from '../components/ui/Avatar';

export function PublicLayout() {
  const { user, isAuthenticated, logout } = useAuth();
  const { data: settings } = usePublicSettings();
  const { data: publicConfig } = usePublicConfig();
  const navigate = useNavigate();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  // Close user dropdown on outside click
  useEffect(() => {
    if (!userDropdownOpen) return;

    function handleClickOutside(e: MouseEvent) {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserDropdownOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setUserDropdownOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [userDropdownOpen]);

  // Lock body scroll when mobile drawer is open
  useEffect(() => {
    if (mobileMenuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileMenuOpen]);

  const handleSignOut = async () => {
    await logout();
    setUserDropdownOpen(false);
    setMobileMenuOpen(false);
    navigate('/');
  };

  const clinicAddress = settings?.address || '14 Turner Road, Bandra West, Mumbai 400050';
  const clinicHours = settings?.workingHours || 'Monday – Saturday: 08:00 AM – 08:00 PM, Sunday: Closed';
  const clinicPhone = settings?.phone || '+91 98201 22334';
  const demoEnabled = Boolean(publicConfig?.demoMode || settings?.demoEnabled);

  return (
    <div className="min-h-screen flex flex-col bg-surface font-sans text-on-surface">
      {/* Accessibility: Skip to Content */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 z-[100] px-4 py-2 bg-secondary text-on-secondary font-bold text-sm rounded-lg shadow-lg"
      >
        Skip to main content
      </a>

      {demoEnabled && (
        <div
          data-testid="demo-banner"
          role="status"
          className="bg-secondary-container/80 text-on-secondary-container border-b border-outline-variant/40 px-4 py-1.5 text-center text-xs font-medium"
        >
          <span className="font-bold">Demo mode:</span> Fictional clinic data only — not for real medical advice or clinical use.
        </div>
      )}

      {/* Sticky Header with Safe-Area Inset Handling */}
      <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-xl shadow-xs border-b border-teal-100/70 pt-[env(safe-area-inset-top,0px)]">
        <div className="h-20 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          {/* Left: Logo and Brand */}
          <Link
            to="/"
            className="flex items-center gap-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary rounded-lg p-1"
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-primary to-secondary flex items-center justify-center text-white shadow-sm font-headline font-bold text-lg">
              MC
            </div>
            <div className="flex flex-col">
              <span className="font-headline text-lg text-on-surface font-bold tracking-tight leading-tight">
                MedConsults
              </span>
              <span className="text-[10px] tracking-widest text-secondary font-semibold uppercase">
                BOOK • CONSULT • CARE
              </span>
            </div>
          </Link>

          {/* Centre: Main Navigation Links (Desktop Frosted Glass Capsule) */}
          <nav
            aria-label="Main Navigation"
            className="hidden lg:flex items-center gap-1 bg-white/70 backdrop-blur-xl border border-teal-100/90 shadow-clinical-card p-1.5 rounded-full"
          >
            <Link
              to="/doctors"
              className="text-on-surface-variant hover:text-primary hover:bg-white text-sm font-semibold px-4.5 py-2 rounded-full transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary"
            >
              Find Doctors
            </Link>
            <a
              href="/#specialties"
              className="text-on-surface-variant hover:text-primary hover:bg-white text-sm font-semibold px-4.5 py-2 rounded-full transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary"
            >
              Specialties
            </a>
            <a
              href="/#how-it-works"
              className="text-on-surface-variant hover:text-primary hover:bg-white text-sm font-semibold px-4.5 py-2 rounded-full transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary"
            >
              How it works
            </a>
            <a
              href="/#clinic-info"
              className="text-on-surface-variant hover:text-primary hover:bg-white text-sm font-semibold px-4.5 py-2 rounded-full transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary"
            >
              Contact
            </a>
          </nav>

          {/* Right: Actions / Auth State */}
          <div className="hidden sm:flex items-center gap-2.5 md:gap-3">
            {/* Optional Demo Menu */}
            {demoEnabled && <DemoMenu demoEnabled={demoEnabled} variant="dropdown" />}

            {isAuthenticated && user ? (
              /* Signed In: Avatar Menu */
              <div className="relative" ref={userMenuRef}>
                <button
                  type="button"
                  aria-expanded={userDropdownOpen}
                  aria-haspopup="menu"
                  onClick={() => setUserDropdownOpen((prev) => !prev)}
                  className="flex items-center gap-2 p-1.5 rounded-full bg-teal-50/70 hover:bg-teal-100/70 border border-teal-200/60 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary"
                >
                  <Avatar name={user.name} size="sm" />
                  <div className="hidden md:flex flex-col text-left pr-2">
                    <span className="text-xs font-bold text-on-surface leading-tight truncate max-w-[120px]">
                      {user.name}
                    </span>
                    <span className="text-[10px] text-secondary font-semibold uppercase tracking-wider capitalize">
                      {user.role}
                    </span>
                  </div>
                  <span className="material-symbols-outlined text-on-surface text-[18px]">
                    {userDropdownOpen ? 'expand_less' : 'expand_more'}
                  </span>
                </button>

                {userDropdownOpen && (
                  <div
                    role="menu"
                    aria-label="User account menu"
                    className="absolute right-0 mt-2 w-56 rounded-2xl bg-white shadow-xl border border-teal-100 py-2 z-50 animate-fadeIn text-on-surface"
                  >
                    <div className="px-4 py-2 border-b border-teal-100/60">
                      <p className="text-xs font-bold text-on-surface truncate">{user.name}</p>
                      <p className="text-[11px] text-on-surface-variant truncate">{user.email}</p>
                      <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full bg-teal-50 text-primary border border-teal-200/60 text-[10px] font-bold uppercase tracking-wider">
                        {user.role}
                      </span>
                    </div>

                    <div className="p-1">
                      <Link
                        to={getDefaultRouteForRole(user.role)}
                        role="menuitem"
                        onClick={() => setUserDropdownOpen(false)}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-on-surface hover:bg-teal-50/80 transition-colors"
                      >
                        <span className="material-symbols-outlined text-[18px] text-secondary">
                          space_dashboard
                        </span>
                        <span>Go to dashboard</span>
                      </Link>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={handleSignOut}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-error hover:bg-error-container/30 transition-colors"
                      >
                        <span className="material-symbols-outlined text-[18px]">logout</span>
                        <span>Sign out</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* Signed Out: Sign In + Book Appointment */
              <div className="flex items-center gap-2.5">
                <Link
                  to="/sign-in"
                  className="inline-flex items-center justify-center h-10 px-5 rounded-full text-sm font-semibold text-on-surface hover:text-primary bg-white hover:bg-teal-50/80 border border-teal-200/80 shadow-2xs hover:shadow-xs transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary"
                >
                  Sign in
                </Link>
                <Link
                  to="/doctors"
                  className="inline-flex items-center justify-center gap-2 h-10 px-5.5 rounded-full text-sm font-bold text-white bg-gradient-to-r from-primary to-tertiary hover:from-primary hover:to-primary shadow-sm hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary"
                >
                  <span className="material-symbols-outlined text-[17px] text-secondary" aria-hidden="true">
                    calendar_today
                  </span>
                  <span>Book appointment</span>
                </Link>
              </div>
            )}
          </div>

          {/* Mobile Menu Hamburger Button */}
          <div className="flex items-center gap-2 sm:hidden">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open mobile menu"
              className="p-2 rounded-xl text-on-surface hover:bg-teal-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary"
            >
              <span className="material-symbols-outlined text-2xl">menu</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation"
          className="fixed inset-0 z-50 flex justify-end"
        >
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />

          {/* Drawer Surface */}
          <div className="relative w-full max-w-xs bg-white text-on-surface h-full shadow-2xl flex flex-col justify-between p-6 z-10 animate-slideInRight border-l border-teal-100">
            <div>
              {/* Drawer Header */}
              <div className="flex items-center justify-between pb-6 border-b border-teal-100">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-primary to-secondary text-white flex items-center justify-center font-bold text-sm">
                    MC
                  </div>
                  <span className="font-headline font-bold text-base text-on-surface">
                    MedConsults
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close mobile menu"
                  className="p-1 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-teal-50 focus:outline-none"
                >
                  <span className="material-symbols-outlined text-2xl">close</span>
                </button>
              </div>

              {/* Navigation Links */}
              <nav className="flex flex-col gap-2 mt-6">
                <Link
                  to="/doctors"
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-3.5 py-2.5 rounded-xl text-sm font-semibold text-on-surface hover:bg-teal-50/80 hover:text-primary transition-colors"
                >
                  Find Doctors
                </Link>
                <a
                  href="/#specialties"
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-3.5 py-2.5 rounded-xl text-sm font-semibold text-on-surface hover:bg-teal-50/80 hover:text-primary transition-colors"
                >
                  Specialties
                </a>
                <a
                  href="/#how-it-works"
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-3.5 py-2.5 rounded-xl text-sm font-semibold text-on-surface hover:bg-teal-50/80 hover:text-primary transition-colors"
                >
                  How it works
                </a>
                <a
                  href="/#clinic-info"
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-3.5 py-2.5 rounded-xl text-sm font-semibold text-on-surface hover:bg-teal-50/80 hover:text-primary transition-colors"
                >
                  Contact
                </a>
              </nav>

              {/* Optional Demo Menu in Mobile Drawer */}
              {demoEnabled && (
                <div className="mt-6 pt-6 border-t border-teal-100">
                  <DemoMenu
                    demoEnabled={demoEnabled}
                    variant="panel"
                    onSelectRole={() => setMobileMenuOpen(false)}
                  />
                </div>
              )}
            </div>

            {/* Drawer Bottom Actions */}
            <div className="pt-6 border-t border-teal-100 flex flex-col gap-3">
              {isAuthenticated && user ? (
                <>
                  <div className="flex items-center gap-3 p-3 rounded-xl bg-teal-50/60 border border-teal-100">
                    <Avatar name={user.name} size="sm" />
                    <div className="flex flex-col min-w-0">
                      <span className="text-xs font-bold text-on-surface truncate">{user.name}</span>
                      <span className="text-[10px] text-secondary uppercase font-semibold">
                        {user.role}
                      </span>
                    </div>
                  </div>
                  <Link
                    to={getDefaultRouteForRole(user.role)}
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    <Button variant="primary" size="md" className="w-full rounded-full bg-primary text-white">
                      Go to dashboard
                    </Button>
                  </Link>
                  <Button
                    variant="ghost"
                    size="md"
                    onClick={handleSignOut}
                    className="w-full text-error hover:bg-error-container/30 border border-error/20 rounded-full"
                  >
                    Sign out
                  </Button>
                </>
              ) : (
                <>
                  <Link to="/sign-in" onClick={() => setMobileMenuOpen(false)}>
                    <Button
                      variant="outline"
                      size="md"
                      className="w-full rounded-full border border-slate-200/90 text-on-surface hover:bg-teal-50"
                    >
                      Sign in
                    </Button>
                  </Link>
                  <Link to="/doctors" onClick={() => setMobileMenuOpen(false)}>
                    <Button
                      variant="primary"
                      size="md"
                      className="w-full rounded-full bg-primary text-white font-bold"
                    >
                      Book appointment
                    </Button>
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Main Content Landmark */}
      <main id="main-content" className="flex-1 focus:outline-none">
        <Outlet />
      </main>

      {/* Footer (Matches UI Reference Image 2) */}
      <footer className="bg-surface-container-low text-on-surface-variant border-t border-teal-100/80 pt-16 pb-12 px-4 sm:px-6 lg:px-8 mt-auto shadow-xs">
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
          {/* Column 1: Brand & Accreditation */}
          <div className="flex flex-col gap-3 lg:col-span-1">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-primary to-secondary text-white flex items-center justify-center font-bold text-base shadow-xs">
                MC
              </div>
              <span className="font-headline text-lg font-bold text-on-surface">
                MedConsults
              </span>
            </div>
            <p className="text-xs text-secondary font-semibold tracking-widest uppercase">
              Book • Consult • Care
            </p>
            <p className="text-xs text-on-surface-variant leading-relaxed mt-1">
              Nationally accredited specialist consultation network connecting patients with board-certified physicians, dental surgeons, and verified tertiary health centers.
            </p>
          </div>

          {/* Column 2: Quick Links */}
          <div className="flex flex-col gap-3 text-xs">
            <span className="font-headline text-xs font-bold text-on-surface uppercase tracking-wider">
              Quick Links
            </span>
            <ul className="flex flex-col gap-2">
              <li>
                <Link to="/doctors" className="hover:text-primary transition-colors">
                  Find Doctors
                </Link>
              </li>
              <li>
                <Link to="/doctors?specialty=Dentistry" className="hover:text-primary transition-colors">
                  Dental Specialists
                </Link>
              </li>
              <li>
                <a href="/#how-it-works" className="hover:text-primary transition-colors">
                  In-Clinic Care
                </a>
              </li>
              <li>
                <a href="/#clinic-info" className="hover:text-primary transition-colors">
                  Emergency Directory
                </a>
              </li>
              <li>
                <a href="/#available-doctors" className="hover:text-primary transition-colors">
                  Fee Transparency
                </a>
              </li>
            </ul>
          </div>

          {/* Column 3: Portals & Operations */}
          <div className="flex flex-col gap-3 text-xs">
            <span className="font-headline text-xs font-bold text-on-surface uppercase tracking-wider">
              Portals &amp; Operations
            </span>
            <ul className="flex flex-col gap-2">
              <li>
                <Link to="/patient" className="hover:text-primary transition-colors">
                  Patient Dashboard
                </Link>
              </li>
              <li>
                <Link to="/doctor" className="hover:text-primary transition-colors">
                  Doctor Practice Suite
                </Link>
              </li>
              <li>
                <a href="/#how-it-works" className="hover:text-primary transition-colors">
                  OPD Queue Management
                </a>
              </li>
              <li>
                <Link to="/admin" className="hover:text-primary transition-colors">
                  Admin Console
                </Link>
              </li>
              <li>
                <Link to="/join-as-doctor" className="hover:text-primary transition-colors">
                  Doctor Verification
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 4: Contact & Support */}
          <div className="flex flex-col gap-3 text-xs">
            <span className="font-headline text-xs font-bold text-on-surface uppercase tracking-wider">
              Contact &amp; Support
            </span>
            <div className="flex flex-col gap-2">
              <p className="text-xs text-on-surface-variant leading-relaxed">
                <span className="font-semibold text-on-surface">Clinic:</span> {clinicAddress}
              </p>
              <p className="text-xs text-on-surface-variant">
                <span className="font-semibold text-on-surface">Hours:</span> {clinicHours}
              </p>
              <p className="text-xs text-on-surface-variant">
                <span className="font-semibold text-on-surface">Reception Desk:</span> {clinicPhone}
              </p>
              <p className="text-xs text-on-surface-variant">
                <span className="font-semibold text-on-surface">Direct:</span> contact@medconsults.demo
              </p>
              <div className="mt-1 inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-teal-50 border border-teal-200/80 text-primary text-[11px] font-semibold w-fit shadow-xs">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" aria-hidden="true" />
                <span>Bandra West Clinic</span>
              </div>
            </div>
          </div>
        </div>

        {/* Legal Disclaimer & Demonstration Note (Matches Image 2) */}
        <div className="max-w-7xl mx-auto pt-8 mt-8 border-t border-teal-100/80 flex flex-col md:flex-row items-center justify-between text-xs text-on-surface-variant/80 gap-4 text-center md:text-left">
          <p>© {new Date().getFullYear()} MedConsults Healthcare Technologies. Portfolio Demo Platform.</p>
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
            <Link to="/privacy" className="hover:text-primary transition-colors">
              Privacy Policy
            </Link>
            <span>•</span>
            <Link to="/terms" className="hover:text-primary transition-colors">
              Terms of Service
            </Link>
            <span>•</span>
            <Link to="/cookies" className="hover:text-primary transition-colors">
              Cookie Notice
            </Link>
            <span>•</span>
            <Link to="/terms" className="hover:text-primary transition-colors">
              Medical Disclaimer
            </Link>
            <span>•</span>
            <a href="/#how-it-works" className="text-primary hover:underline transition-colors font-medium">
              Pay at Clinic
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
