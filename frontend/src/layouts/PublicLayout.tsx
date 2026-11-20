import { Link, Outlet } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { Button } from '../components/ui/Button';

export function PublicLayout() {
  const { user, isAuthenticated } = useAuth();

  return (
    <div className="min-h-screen flex flex-col bg-surface font-sans text-on-surface">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-primary-container/95 backdrop-blur-md shadow-[0_4px_24px_rgba(11,31,58,0.25)] border-b border-on-primary/10">
        <div className="h-20 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          {/* Logo & Brand */}
          <Link to="/" className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-secondary to-secondary-container flex items-center justify-center text-on-secondary shadow-md font-headline font-bold text-lg">
              MC
            </div>
            <div className="flex flex-col">
              <span className="font-headline text-lg text-on-primary font-bold tracking-tight leading-tight">
                MedConsults
              </span>
              <span className="text-[10px] tracking-widest text-on-primary-container font-semibold uppercase">
                BOOK • CONSULT • CARE
              </span>
            </div>
          </Link>

          {/* Desktop Navigation Links */}
          <nav className="hidden md:flex items-center gap-2">
            <Link
              to="/"
              className="text-on-primary-container hover:text-on-primary text-xs font-semibold px-4 py-2 rounded-full transition-colors"
            >
              Find Doctors
            </Link>
            <Link
              to="/sign-in"
              className="text-on-primary-container hover:text-on-primary text-xs font-semibold px-4 py-2 rounded-full transition-colors"
            >
              Doctor Portal
            </Link>
            <Link
              to="/sign-in"
              className="text-on-primary-container hover:text-on-primary text-xs font-semibold px-4 py-2 rounded-full transition-colors"
            >
              Admin Login
            </Link>
          </nav>

          {/* User / Auth Actions */}
          <div className="flex items-center gap-2 sm:gap-3">
            {isAuthenticated && user ? (
              <Link to={`/${user.role}`}>
                <Button variant="secondary" size="sm">
                  <span className="material-symbols-outlined text-[16px]">space_dashboard</span>
                  <span>My Portal ({user.role})</span>
                </Button>
              </Link>
            ) : (
              <>
                <Link to="/sign-in">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-on-primary-container hover:text-on-primary hover:bg-on-primary/10"
                  >
                    Log In
                  </Button>
                </Link>
                <Link to="/sign-up">
                  <Button variant="primary" size="sm">
                    Sign Up
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Viewport */}
      <main className="flex-1">
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="bg-primary-container text-on-primary-container border-t border-on-primary/10 py-12 px-4 sm:px-6 lg:px-8 mt-auto">
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="flex flex-col gap-3 md:col-span-2">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-secondary text-on-secondary flex items-center justify-center font-bold text-sm">
                MC
              </div>
              <span className="font-headline text-lg font-bold text-on-primary">
                MedConsults Clinic
              </span>
            </div>
            <p className="text-sm text-on-primary-container/80 max-w-md leading-relaxed">
              Modern in-clinic healthcare consultations and digital OPD queues. Bandra West,
              Mumbai. Pay directly at the clinic with ₹0 advance commitment.
            </p>
            <div className="text-xs text-on-primary-container/70 mt-2 flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[16px] text-secondary-fixed">
                location_on
              </span>
              <span>14 Turner Road, Bandra West, Mumbai 400050</span>
            </div>
          </div>

          <div className="flex flex-col gap-2 text-sm">
            <span className="font-headline text-xs font-bold text-on-primary uppercase tracking-wider mb-1">
              Clinic Hours
            </span>
            <span className="text-xs text-on-primary-container/80">Monday – Saturday</span>
            <span className="text-xs font-semibold text-on-primary">8:00 AM – 8:00 PM</span>
            <span className="text-xs text-on-primary-container/80 mt-2">Sunday</span>
            <span className="text-xs font-semibold text-on-primary">9:00 AM – 1:00 PM (Emergency OPD)</span>
          </div>

          <div className="flex flex-col gap-2 text-sm">
            <span className="font-headline text-xs font-bold text-on-primary uppercase tracking-wider mb-1">
              Portals
            </span>
            <Link to="/sign-in" className="text-xs hover:text-on-primary transition-colors">
              Patient Portal Login
            </Link>
            <Link to="/sign-in" className="text-xs hover:text-on-primary transition-colors">
              Doctor Consultation Suite
            </Link>
            <Link to="/sign-in" className="text-xs hover:text-on-primary transition-colors">
              Reception Staff CRM
            </Link>
            <Link to="/sign-in" className="text-xs hover:text-on-primary transition-colors">
              Administrative Console
            </Link>
          </div>
        </div>

        <div className="max-w-7xl mx-auto pt-8 mt-8 border-t border-on-primary/10 flex flex-col sm:flex-row items-center justify-between text-xs text-on-primary-container/60 gap-4">
          <p>© {new Date().getFullYear()} MedConsults CRM. All rights reserved.</p>
          <p>Secure, role-based healthcare portal for single-clinic operational management.</p>
        </div>
      </footer>
    </div>
  );
}
