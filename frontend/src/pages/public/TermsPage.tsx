import { Link } from 'react-router-dom';
import { useDocumentMeta } from '../../lib/seo';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';

export function TermsPage() {
  useDocumentMeta(
    'Terms of Service',
    'Demonstration terms of service for MedConsults single-clinic healthcare management platform.'
  );

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
      <Card variant="elevated" padding="lg" className="flex flex-col gap-6">
        <div>
          <span className="font-headline text-xs font-bold uppercase tracking-wider text-secondary">
            Demonstration Protocol
          </span>
          <h1 className="font-headline text-3xl font-bold text-on-surface tracking-tight mt-1">
            Terms of Service
          </h1>
          <p className="text-xs text-on-surface-variant mt-1">
            Last updated: February 2025 • Single-clinic demonstration platform
          </p>
        </div>

        <div className="prose text-xs sm:text-sm text-on-surface-variant leading-relaxed flex flex-col gap-4 border-t border-outline-variant/30 pt-6">
          <p>
            Welcome to MedConsults. By accessing or interacting with this demonstration platform, you acknowledge that it is a software engineering portfolio application designed to exhibit clinic CRM, OPD queue management, and role-based access control architecture.
          </p>

          <h2 className="font-headline text-base font-bold text-on-surface">
            1. Nature of the Service
          </h2>
          <p>
            MedConsults represents a single in-clinic facility in Bandra West, Mumbai. All appointments, queue passes, doctor listings, and medical records are fictional demonstration entries. The platform does not facilitate tele-consultations or emergency care.
          </p>

          <h2 className="font-headline text-base font-bold text-on-surface">
            2. In-Clinic Settlement
          </h2>
          <p>
            In accordance with the product specifications, appointment reservations incur ₹0 advance booking fees. All consultation payments are settled directly in-person at the clinic reception desk upon arrival.
          </p>

          <h2 className="font-headline text-base font-bold text-on-surface">
            3. No Real Medical Advice
          </h2>
          <p>
            Content presented within this platform is for demonstration and evaluation purposes only and should not be construed as clinical medical advice or diagnosis. In case of an emergency, please visit the nearest hospital or emergency facility.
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
