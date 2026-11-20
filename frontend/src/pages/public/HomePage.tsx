import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';

export function HomePage() {
  return (
    <div className="flex flex-col items-center justify-center py-16 sm:py-24 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto text-center">
      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-secondary-container/40 text-on-secondary-container text-xs font-bold uppercase tracking-wider mb-6">
        <span className="w-2 h-2 rounded-full bg-secondary animate-pulse" />
        Bandra West, Mumbai • Single-Clinic Healthcare CRM
      </div>

      <h1 className="font-headline text-3xl sm:text-5xl lg:text-6xl font-extrabold text-on-surface tracking-tight leading-tight max-w-3xl">
        Modern Clinical Consultations &amp; Real-time OPD Queue
      </h1>

      <p className="text-base sm:text-lg text-on-surface-variant max-w-2xl mt-4 mb-8 leading-relaxed">
        Experience seamless healthcare at MedConsults. Reserve appointments with top specialists with ₹0 advance commitment and receive a digital queue pass directly on your device.
      </p>

      <div className="flex flex-wrap items-center justify-center gap-4">
        <Link to="/sign-in">
          <Button variant="primary" size="lg">
            <span className="material-symbols-outlined text-[20px]">login</span>
            <span>Access Portal</span>
          </Button>
        </Link>
        <Link to="/sign-up">
          <Button variant="outline" size="lg">
            <span className="material-symbols-outlined text-[20px]">person_add</span>
            <span>Register as Patient</span>
          </Button>
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mt-16 w-full text-left">
        <div className="p-6 bg-surface-container-lowest rounded-2xl border border-outline-variant/30 shadow-sm flex flex-col gap-2">
          <div className="w-10 h-10 rounded-xl bg-secondary-container/50 text-secondary flex items-center justify-center">
            <span className="material-symbols-outlined text-[22px]">calendar_month</span>
          </div>
          <h3 className="font-bold text-on-surface text-base">In-Clinic Booking</h3>
          <p className="text-xs text-on-surface-variant leading-relaxed">
            Choose specialist time slots with real-time availability and automatic calendar conflict prevention.
          </p>
        </div>

        <div className="p-6 bg-surface-container-lowest rounded-2xl border border-outline-variant/30 shadow-sm flex flex-col gap-2">
          <div className="w-10 h-10 rounded-xl bg-secondary-container/50 text-secondary flex items-center justify-center">
            <span className="material-symbols-outlined text-[22px]">qr_code_2</span>
          </div>
          <h3 className="font-bold text-on-surface text-base">Digital OPD Passes</h3>
          <p className="text-xs text-on-surface-variant leading-relaxed">
            Live sequential daily token numbers per doctor with dynamic wait time estimation algorithm.
          </p>
        </div>

        <div className="p-6 bg-surface-container-lowest rounded-2xl border border-outline-variant/30 shadow-sm flex flex-col gap-2">
          <div className="w-10 h-10 rounded-xl bg-secondary-container/50 text-secondary flex items-center justify-center">
            <span className="material-symbols-outlined text-[22px]">shield</span>
          </div>
          <h3 className="font-bold text-on-surface text-base">Role-Based Security</h3>
          <p className="text-xs text-on-surface-variant leading-relaxed">
            Strict isolation between patients, doctors, reception staff, and clinic administrators.
          </p>
        </div>
      </div>
    </div>
  );
}
