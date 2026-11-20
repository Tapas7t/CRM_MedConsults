import { Link } from 'react-router-dom';
import { useDocumentMeta } from '../../lib/seo';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';

export function PrivacyPage() {
  useDocumentMeta(
    'Privacy Policy',
    'Demonstration privacy policy for MedConsults single-clinic healthcare management platform.'
  );

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
      <Card variant="elevated" padding="lg" className="flex flex-col gap-6">
        <div>
          <span className="font-headline text-xs font-bold uppercase tracking-wider text-secondary">
            Demonstration Protocol
          </span>
          <h1 className="font-headline text-3xl font-bold text-on-surface tracking-tight mt-1">
            Privacy Policy
          </h1>
          <p className="text-xs text-on-surface-variant mt-1">
            Last updated: February 2025 • Single-clinic demonstration platform
          </p>
        </div>

        <div className="prose text-xs sm:text-sm text-on-surface-variant leading-relaxed flex flex-col gap-4 border-t border-outline-variant/30 pt-6">
          <p>
            MedConsults is a software engineering portfolio demonstration project simulating single-clinic in-person consultation workflows in Bandra West, Mumbai. All clinical schedules, patient profiles, and doctor dossiers are purely fictional.
          </p>

          <h2 className="font-headline text-base font-bold text-on-surface">
            1. Role-Based Information Isolation
          </h2>
          <p>
            Within the simulated platform, clinical consultation records are strictly confidential: clinical diagnoses and notes authored by a doctor are visible exclusively to the authoring doctor and, when marked shared, to the verified patient. Administrative staff and receptionists do not have access to clinical notes.
          </p>

          <h2 className="font-headline text-base font-bold text-on-surface">
            2. Token Security &amp; Storage
          </h2>
          <p>
            Access credentials live exclusively in browser memory during an active session and are never written to permanent web storage (localStorage or sessionStorage). Refresh tokens are managed via secure, HttpOnly browser cookies scoped strictly to the authentication endpoint path.
          </p>

          <h2 className="font-headline text-base font-bold text-on-surface">
            3. Fictional Patient Records
          </h2>
          <p>
            No real patient data is collected, stored, or processed. Do not enter real personal health information or confidential data into this platform.
          </p>
        </div>

        <div className="pt-4 border-t border-outline-variant/30">
          <Link to="/">
            <Button variant="outline" size="sm">
              <span className="material-symbols-outlined text-base">arrow_back</span>
              <span>Back to Home</span>
            </Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}
