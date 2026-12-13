import { Link } from 'react-router-dom';
import { useDocumentMeta } from '../../lib/seo';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';

export function CookiePage() {
  useDocumentMeta(
    'Cookie Notice',
    'Essential cookie and browser storage notice for the MedConsults portfolio demo platform.'
  );

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
      <Card variant="elevated" padding="lg" className="flex flex-col gap-6">
        <div>
          <span className="font-headline text-xs font-bold uppercase tracking-wider text-secondary">
            Demonstration Protocol
          </span>
          <h1 className="font-headline text-3xl font-bold text-on-surface tracking-tight mt-1">
            Cookie Notice
          </h1>
          <p className="text-xs text-on-surface-variant mt-1">
            Last updated: December 2026 • Single-clinic portfolio demonstration platform
          </p>
        </div>

        <div className="prose text-xs sm:text-sm text-on-surface-variant leading-relaxed flex flex-col gap-4 border-t border-teal-100/80 pt-6">
          <p>
            MedConsults is a portfolio demonstration project using purely fictional clinic data. It does not provide real medical advice, diagnosis, or treatment, and is not intended for clinical use.
          </p>

          <h2 className="font-headline text-base font-bold text-on-surface">
            1. Strictly Essential Session Cookie
          </h2>
          <p>
            When you sign in, the backend sets a single strictly essential, <code>HttpOnly</code> refresh cookie scoped to <code>/api/v1/auth</code> to maintain your authenticated session across page reloads. Short-lived access tokens are kept only in browser memory and are never written to <code>localStorage</code> or <code>sessionStorage</code>.
          </p>

          <h2 className="font-headline text-base font-bold text-on-surface">
            2. Interface Preferences
          </h2>
          <p>
            Portal navigation preferences (such as sidebar collapse state) may be stored locally in your browser. MedConsults sets no advertising, analytics, or cross-site tracking cookies.
          </p>
        </div>

        <div className="pt-4 border-t border-teal-100/80 flex items-center justify-between">
          <Link to="/">
            <Button variant="secondary" size="sm">
              Return to Home
            </Button>
          </Link>
          <Link to="/privacy" className="text-xs font-semibold text-secondary hover:underline">
            Read Privacy Policy →
          </Link>
        </div>
      </Card>
    </div>
  );
}
