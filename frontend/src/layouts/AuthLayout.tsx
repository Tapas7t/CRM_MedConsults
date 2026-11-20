import { Link, Outlet } from 'react-router-dom';

export function AuthLayout() {
  return (
    <div className="min-h-screen flex flex-col bg-background font-sans text-on-surface relative overflow-hidden">
      {/* Atmospheric Background Ambient Glows */}
      <div
        aria-hidden="true"
        className="absolute -top-40 left-1/2 -translate-x-1/2 w-[720px] h-[480px] bg-gradient-to-b from-secondary-container/30 via-primary-fixed/20 to-transparent blur-3xl pointer-events-none -z-10"
      />
      <div
        aria-hidden="true"
        className="absolute bottom-0 right-10 w-[420px] h-[360px] bg-secondary-fixed/15 blur-3xl pointer-events-none -z-10"
      />

      {/* Top Header */}
      <header className="h-16 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between shrink-0">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-secondary to-secondary-container flex items-center justify-center text-on-secondary font-bold text-sm shadow-sm">
            MC
          </div>
          <span className="font-headline font-bold text-primary tracking-tight text-base">
            MedConsults
          </span>
        </Link>

        <Link
          to="/"
          className="text-xs font-semibold text-on-surface-variant hover:text-primary transition-colors flex items-center gap-1"
        >
          <span className="material-symbols-outlined text-[16px]">arrow_back</span>
          <span>Back to Home</span>
        </Link>
      </header>

      {/* Auth Content Card Viewport */}
      <main className="flex-1 flex flex-col items-center justify-center p-4 sm:p-6 lg:p-8">
        <div className="w-full max-w-[520px]">
          <Outlet />
        </div>
      </main>

      {/* Discreet Security Footer */}
      <footer className="py-6 text-center text-xs text-outline shrink-0">
        <span>Protected by secure, role-based session management</span>
      </footer>
    </div>
  );
}
