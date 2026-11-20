import { Link, Outlet } from 'react-router-dom';

export function AuthLayout() {
  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-white via-[#F8FCFB] to-[#F1F9F6] font-sans text-[#0F292B] relative overflow-hidden">
      {/* Atmospheric Background Ambient Glows */}
      <div
        aria-hidden="true"
        className="absolute -top-40 left-1/2 -translate-x-1/2 w-[720px] h-[480px] bg-gradient-to-b from-[#D5F3EC]/50 via-[#B5EAE0]/30 to-transparent blur-3xl pointer-events-none -z-10"
      />
      <div
        aria-hidden="true"
        className="absolute bottom-0 right-10 w-[420px] h-[360px] bg-[#D5F3EC]/40 blur-3xl pointer-events-none -z-10"
      />

      {/* Top Header */}
      <header className="h-16 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between shrink-0">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-[#0D3B3E] to-[#3FA396] flex items-center justify-center text-white font-bold text-sm shadow-xs">
            MC
          </div>
          <span className="font-headline font-bold text-[#0F292B] tracking-tight text-base">
            MedConsults
          </span>
        </Link>

        <Link
          to="/"
          className="text-xs font-semibold text-[#4A6062] hover:text-[#0D3B3E] transition-colors flex items-center gap-1 px-3 py-1.5 rounded-full hover:bg-teal-50"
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
      <footer className="py-6 text-center text-xs text-[#6B8284] shrink-0">
        <span>Protected by secure, role-based session management</span>
      </footer>
    </div>
  );
}
