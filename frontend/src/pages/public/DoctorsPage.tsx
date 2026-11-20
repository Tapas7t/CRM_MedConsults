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
        <div className="w-14 h-14 rounded-2xl bg-teal-50 border border-teal-200/80 text-[#3FA396] flex items-center justify-center shadow-xs">
          <span className="material-symbols-outlined text-3xl">stethoscope</span>
        </div>
        <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-teal-50 border border-teal-200/80 text-[#0D3B3E] text-xs font-bold uppercase tracking-wider">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
          Phase 7 Module Coming Next
        </div>
        <h1 className="font-headline text-2xl sm:text-3xl font-bold text-[#0F292B] tracking-tight">
          Doctor Directory &amp; Slot Booking
        </h1>
        <p className="text-xs sm:text-sm text-[#4A6062] max-w-md leading-relaxed">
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
