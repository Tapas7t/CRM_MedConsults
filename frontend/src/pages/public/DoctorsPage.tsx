import { Link } from 'react-router-dom';
import { useDocumentMeta } from '../../lib/seo';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';

export function DoctorsPage() {
  useDocumentMeta(
    'Find Doctors',
    'Search specialist physicians and book in-clinic consultations at MedConsults Bandra West.'
  );

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 text-center">
      <Card variant="elevated" padding="lg" className="flex flex-col items-center gap-4">
        <div className="w-14 h-14 rounded-2xl bg-secondary-container/40 text-secondary flex items-center justify-center">
          <span className="material-symbols-outlined text-3xl">stethoscope</span>
        </div>
        <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-surface-container text-secondary text-xs font-bold uppercase tracking-wider">
          <span className="w-1.5 h-1.5 rounded-full bg-secondary" />
          Phase 7 Module Coming Next
        </div>
        <h1 className="font-headline text-2xl sm:text-3xl font-bold text-on-surface tracking-tight">
          Doctor Directory &amp; Slot Booking
        </h1>
        <p className="text-xs sm:text-sm text-on-surface-variant max-w-md leading-relaxed">
          The full doctor search catalogue with real-time slot selection and appointment booking flow will be implemented in Phase 7.
        </p>
        <Link to="/" className="mt-2">
          <Button variant="primary" size="md">
            Return to Home Page
          </Button>
        </Link>
      </Card>
    </div>
  );
}
