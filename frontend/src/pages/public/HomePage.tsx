import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { usePublicSettings } from '../../lib/usePublicSettings';
import { useDocumentMeta } from '../../lib/seo';
import { Button } from '../../components/ui/Button';
import { Avatar } from '../../components/ui/Avatar';
import { Badge } from '../../components/ui/Badge';
import { Card } from '../../components/ui/Card';
import { Skeleton } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import type { DoctorPublic } from '../../types';

const SPECIALTIES = [
  { name: 'Cardiology', icon: 'favorite', description: 'Preventive cardiology & heart health' },
  { name: 'Dermatology', icon: 'healing', description: 'Clinical skin care & cosmetologist' },
  { name: 'Orthopedics', icon: 'accessibility_new', description: 'Joint preservation & bone care' },
  { name: 'Pediatrics', icon: 'child_care', description: 'Newborn wellness & child health' },
  { name: 'General Medicine', icon: 'medical_services', description: 'Chronic metabolic & internal care' },
  { name: 'Gynecology', icon: 'female', description: 'Women health & maternal care' },
  { name: 'ENT', icon: 'hearing', description: 'Ear, nose, throat & sinus care' },
  { name: 'Neurology', icon: 'psychology', description: 'Headache, nerve & neurological care' },
];

function formatRupees(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function HomePage() {
  useDocumentMeta(
    'Specialist Doctor Consultations & Digital OPD Queue',
    'Book verified doctor appointments at MedConsults clinic in Bandra West, Mumbai. Pay at clinic with zero advance fee.'
  );

  const navigate = useNavigate();
  const { data: clinicSettings } = usePublicSettings();

  const [searchSpecialty, setSearchSpecialty] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  // Fetch first 4 approved doctors
  const {
    data: doctorsData,
    isLoading: isDoctorsLoading,
    isError: isDoctorsError,
    refetch: refetchDoctors,
  } = useQuery({
    queryKey: ['publicDoctors', 'featured'],
    queryFn: async () => {
      const res = await api.get<{
        success: true;
        data: { doctors: DoctorPublic[] };
      }>('/doctors', {
        params: { page: 1, limit: 4 },
      });
      return res.data.data.doctors;
    },
    staleTime: 60 * 1000,
  });

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (searchSpecialty) params.set('specialty', searchSpecialty);
    if (searchQuery.trim()) params.set('q', searchQuery.trim());
    navigate(`/doctors?${params.toString()}`);
  };

  const clinicName = clinicSettings?.clinicName || 'MedConsults Clinic';
  const clinicAddress = clinicSettings?.address || '14 Turner Road, Bandra West, Mumbai 400050';
  const clinicHours = clinicSettings?.workingHours || 'Monday – Saturday: 08:00 AM – 08:00 PM, Sunday: Closed';
  const clinicPhone = clinicSettings?.phone || '+91 98201 22334';

  return (
    <div className="flex flex-col w-full">
      {/* 1. Hero Section */}
      <section
        aria-labelledby="hero-heading"
        className="relative bg-primary-container text-on-primary overflow-hidden pt-12 lg:pt-20 pb-20 lg:pb-28 border-b border-on-primary/10"
      >
        {/* Ambient Gradient Glows (CSS only) */}
        <div
          aria-hidden="true"
          className="absolute -top-32 -left-32 w-96 h-96 rounded-full bg-gradient-to-br from-[#0050FF]/25 to-secondary/20 blur-[120px] pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="absolute top-1/4 -right-20 w-96 h-96 rounded-full bg-gradient-to-bl from-secondary-fixed/20 to-transparent blur-[120px] pointer-events-none"
        />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Left Hero Content */}
            <div className="lg:col-span-7 flex flex-col gap-6">
              <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-surface-container-lowest/10 backdrop-blur-md border border-on-primary/15 w-fit">
                <span className="w-2 h-2 rounded-full bg-secondary-fixed animate-ping" />
                <span className="font-headline text-xs font-bold uppercase tracking-wider text-secondary-fixed">
                  Bandra West Clinic • Live OPD Active
                </span>
              </div>

              <h1
                id="hero-heading"
                className="font-headline text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-on-primary leading-tight"
              >
                Verified In-Clinic Healthcare,{' '}
                <span className="font-editorial text-secondary-fixed font-normal italic">
                  reimagined
                </span>{' '}
                for clarity.
              </h1>

              <p className="text-base sm:text-lg text-on-primary-container max-w-xl leading-relaxed">
                Book a doctor at our Bandra West clinic, pay at the clinic, and get a digital queue pass
              </p>

              {/* Master Search Bar */}
              <form
                onSubmit={handleSearchSubmit}
                className="p-2 sm:p-2.5 rounded-2xl bg-surface-container-lowest/10 backdrop-blur-xl border border-on-primary/15 shadow-clinical-elevated flex flex-col sm:flex-row items-stretch gap-2"
              >
                {/* Specialty Select */}
                <div className="flex-1 flex items-center gap-2 px-3 py-2 bg-surface-container-lowest/5 rounded-xl border border-on-primary/10">
                  <span className="material-symbols-outlined text-secondary-fixed text-xl">
                    stethoscope
                  </span>
                  <select
                    value={searchSpecialty}
                    onChange={(e) => setSearchSpecialty(e.target.value)}
                    aria-label="Select medical specialty"
                    className="w-full bg-transparent text-on-primary text-xs sm:text-sm font-medium focus:outline-none cursor-pointer [&>option]:bg-primary-container [&>option]:text-on-primary"
                  >
                    <option value="">All Specialties</option>
                    {SPECIALTIES.map((spec) => (
                      <option key={spec.name} value={spec.name}>
                        {spec.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Doctor Name Search */}
                <div className="flex-1 flex items-center gap-2 px-3 py-2 bg-surface-container-lowest/5 rounded-xl border border-on-primary/10">
                  <span className="material-symbols-outlined text-secondary-fixed text-xl">
                    search
                  </span>
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Doctor name or condition"
                    aria-label="Search doctor name or condition"
                    className="w-full bg-transparent text-on-primary placeholder:text-on-primary-container text-xs sm:text-sm focus:outline-none"
                  />
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  className="font-bold shrink-0 shadow-clinical-glow"
                >
                  Find Doctors
                </Button>
              </form>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-4 pt-2">
                <Link to="/doctors">
                  <Button variant="primary" size="lg" className="font-bold">
                    <span className="material-symbols-outlined text-[20px]">search</span>
                    <span>Find a doctor</span>
                  </Button>
                </Link>
                <Link to="/sign-up">
                  <Button
                    variant="outline"
                    size="lg"
                    className="text-on-primary border-on-primary/30 hover:bg-on-primary/10 font-semibold"
                  >
                    <span className="material-symbols-outlined text-[20px]">person_add</span>
                    <span>Create patient account</span>
                  </Button>
                </Link>
              </div>
            </div>

            {/* Right: Stylized CSS & Inline SVG Visual (No Stock Photos) */}
            <div className="lg:col-span-5 flex items-center justify-center pt-6 lg:pt-0">
              <div className="relative w-full max-w-sm sm:max-w-md p-6 rounded-3xl bg-surface-container-lowest/10 backdrop-blur-2xl border border-on-primary/20 shadow-clinical-elevated flex flex-col gap-5 text-on-primary">
                {/* Decorative background glow */}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 rounded-3xl bg-gradient-to-tr from-secondary/15 via-transparent to-transparent pointer-events-none"
                />

                {/* Card Top: Header & Live Indicator */}
                <div className="flex items-center justify-between pb-3 border-b border-on-primary/15 relative z-10">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-secondary text-on-secondary flex items-center justify-center font-bold text-xs shadow-sm">
                      MC
                    </div>
                    <div>
                      <p className="text-xs font-bold text-on-primary leading-tight">
                        Digital OPD Queue Pass
                      </p>
                      <p className="text-[10px] text-on-primary-container">
                        Bandra West Clinic Desk
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-[10px] font-bold">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    <span>Confirmed</span>
                  </div>
                </div>

                {/* Card Middle: Token & Wait Time */}
                <div className="flex items-baseline justify-between py-2 relative z-10">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-secondary-fixed tracking-wider">
                      Assigned Token
                    </span>
                    <div className="font-headline text-4xl sm:text-5xl font-extrabold text-on-primary tracking-tight">
                      Token #04
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] uppercase font-bold text-on-primary-container tracking-wider">
                      Est. Wait Time
                    </span>
                    <div className="font-headline text-xl sm:text-2xl font-bold text-secondary-fixed">
                      ~12 mins
                    </div>
                  </div>
                </div>

                {/* Card Details: Doctor & Room */}
                <div className="p-3 rounded-xl bg-surface-container-lowest/5 border border-on-primary/10 flex flex-col gap-1 relative z-10">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-on-primary">Dr. Rajesh Kulkarni</span>
                    <span className="text-secondary-fixed text-[11px] font-semibold">Room 101</span>
                  </div>
                  <p className="text-[11px] text-on-primary-container">
                    Cardiology • In-Clinic Consultation
                  </p>
                </div>

                {/* Decorative Geometric SVG Code (No external images) */}
                <div className="flex items-center justify-between pt-2 border-t border-on-primary/15 relative z-10">
                  <div className="flex items-center gap-2">
                    <svg
                      className="w-10 h-10 text-secondary-fixed"
                      viewBox="0 0 40 40"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                      aria-label="Stylized verification code"
                    >
                      <rect x="2" y="2" width="12" height="12" rx="2" stroke="currentColor" strokeWidth="2" />
                      <rect x="5" y="5" width="6" height="6" fill="currentColor" />
                      <rect x="26" y="2" width="12" height="12" rx="2" stroke="currentColor" strokeWidth="2" />
                      <rect x="29" y="5" width="6" height="6" fill="currentColor" />
                      <rect x="2" y="26" width="12" height="12" rx="2" stroke="currentColor" strokeWidth="2" />
                      <rect x="5" y="29" width="6" height="6" fill="currentColor" />
                      <rect x="18" y="6" width="4" height="4" fill="currentColor" />
                      <rect x="18" y="18" width="4" height="4" fill="currentColor" />
                      <rect x="30" y="18" width="4" height="4" fill="currentColor" />
                      <rect x="18" y="30" width="4" height="4" fill="currentColor" />
                      <rect x="26" y="26" width="4" height="4" fill="currentColor" />
                      <rect x="34" y="34" width="4" height="4" fill="currentColor" />
                    </svg>
                    <div className="flex flex-col">
                      <span className="font-mono text-xs font-bold text-on-primary tracking-wider">
                        APT-8X92KM
                      </span>
                      <span className="text-[10px] text-on-primary-container">
                        Scan at reception desk
                      </span>
                    </div>
                  </div>

                  <span className="px-2.5 py-1 rounded-lg bg-surface-container-lowest/15 text-[10px] font-bold text-on-primary">
                    Pay at clinic
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Four-Point Trust Strip */}
      <section
        aria-labelledby="trust-strip-heading"
        className="py-14 bg-surface-container-low border-b border-outline-variant/30"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 id="trust-strip-heading" className="sr-only">
            Core Clinic Principles
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* 1. Pay at the clinic */}
            <Card variant="default" padding="lg" className="flex flex-col gap-2">
              <div className="w-12 h-12 rounded-xl bg-secondary/10 text-secondary flex items-center justify-center mb-1">
                <span className="material-symbols-outlined text-2xl">price_check</span>
              </div>
              <h3 className="font-headline text-base font-bold text-on-surface">
                Pay at the clinic
              </h3>
              <p className="text-xs text-on-surface-variant leading-relaxed">
                Zero booking fees and no advance payment barriers. Settle doctor consultation charges directly at reception.
              </p>
            </Card>

            {/* 2. Slot locking */}
            <Card variant="default" padding="lg" className="flex flex-col gap-2">
              <div className="w-12 h-12 rounded-xl bg-secondary/10 text-secondary flex items-center justify-center mb-1">
                <span className="material-symbols-outlined text-2xl">event_available</span>
              </div>
              <h3 className="font-headline text-base font-bold text-on-surface">
                Slot locking
              </h3>
              <p className="text-xs text-on-surface-variant leading-relaxed">
                Instant confirmed slot reservation so nobody double-books your preferred consultation time.
              </p>
            </Card>

            {/* 3. Digital OPD queue pass */}
            <Card variant="default" padding="lg" className="flex flex-col gap-2">
              <div className="w-12 h-12 rounded-xl bg-secondary/10 text-secondary flex items-center justify-center mb-1">
                <span className="material-symbols-outlined text-2xl">confirmation_number</span>
              </div>
              <h3 className="font-headline text-base font-bold text-on-surface">
                Digital OPD queue pass
              </h3>
              <p className="text-xs text-on-surface-variant leading-relaxed">
                Receive a sequential daily token with estimated wait times directly on your device.
              </p>
            </Card>

            {/* 4. In-clinic care only */}
            <Card variant="default" padding="lg" className="flex flex-col gap-2">
              <div className="w-12 h-12 rounded-xl bg-secondary/10 text-secondary flex items-center justify-center mb-1">
                <span className="material-symbols-outlined text-2xl">stethoscope</span>
              </div>
              <h3 className="font-headline text-base font-bold text-on-surface">
                In-clinic care only
              </h3>
              <p className="text-xs text-on-surface-variant leading-relaxed">
                Focused exclusively on verified in-person clinical examinations and personal doctor continuity.
              </p>
            </Card>
          </div>
        </div>
      </section>

      {/* 3. Available Doctors Section */}
      <section
        id="available-doctors"
        aria-labelledby="available-doctors-heading"
        className="py-16 sm:py-20 bg-background"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary/10 text-secondary text-xs font-bold uppercase tracking-wider mb-2">
                <span className="material-symbols-outlined text-sm">hub</span>
                <span>Bandra West Clinic</span>
              </div>
              <h2
                id="available-doctors-heading"
                className="font-headline text-2xl sm:text-3xl font-bold text-on-surface tracking-tight"
              >
                Available Doctors
              </h2>
              <p className="text-xs sm:text-sm text-on-surface-variant mt-1">
                Approved clinicians offering in-clinic consultation slots this week.
              </p>
            </div>

            <Link
              to="/doctors"
              className="inline-flex items-center gap-1 text-xs font-bold text-secondary hover:text-on-secondary-container transition-colors"
            >
              <span>View all doctors</span>
              <span className="material-symbols-outlined text-base">arrow_forward</span>
            </Link>
          </div>

          {/* Loading State */}
          {isDoctorsLoading && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="p-5 rounded-2xl bg-surface-container-lowest border border-outline-variant/30 flex flex-col gap-4"
                >
                  <div className="flex items-center gap-3">
                    <Skeleton variant="circular" width="48px" height="48px" />
                    <div className="flex flex-col gap-1.5 flex-1">
                      <Skeleton variant="text" width="70%" />
                      <Skeleton variant="text" width="50%" />
                    </div>
                  </div>
                  <Skeleton variant="rectangular" height="60px" />
                  <Skeleton variant="rectangular" height="36px" className="rounded-xl" />
                </div>
              ))}
            </div>
          )}

          {/* Error State with Retry */}
          {isDoctorsError && (
            <div className="p-8 rounded-2xl bg-error-container/20 border border-error/30 text-center flex flex-col items-center gap-3 max-w-lg mx-auto">
              <span className="material-symbols-outlined text-3xl text-error">error</span>
              <h3 className="font-headline text-base font-bold text-on-surface">
                Unable to load doctors
              </h3>
              <p className="text-xs text-on-surface-variant">
                Could not retrieve available doctors at this time.
              </p>
              <Button variant="secondary" size="sm" onClick={() => refetchDoctors()}>
                Retry
              </Button>
            </div>
          )}

          {/* Empty State */}
          {!isDoctorsLoading && !isDoctorsError && (!doctorsData || doctorsData.length === 0) && (
            <EmptyState
              icon="person_search"
              title="No doctors currently available"
              description="Please check back shortly or contact the clinic reception for walk-in availability."
              action={
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const el = document.getElementById('clinic-info');
                    el?.scrollIntoView({ behavior: 'smooth' });
                  }}
                >
                  Contact Clinic
                </Button>
              }
            />
          )}

          {/* Doctors Grid */}
          {!isDoctorsLoading && !isDoctorsError && doctorsData && doctorsData.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {doctorsData.map((doc) => (
                <Card
                  key={doc._id}
                  variant="elevated"
                  padding="md"
                  className="flex flex-col justify-between hover:-translate-y-1 transition-transform"
                >
                  <div className="flex flex-col gap-3">
                    {/* Header: Avatar, Name & Online Badge */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar name={doc.name} size="md" />
                        <div className="flex flex-col min-w-0">
                          <h3 className="font-headline text-sm font-bold text-on-surface truncate">
                            {doc.name}
                          </h3>
                          <span className="text-xs font-semibold text-secondary truncate">
                            {doc.specialty}
                          </span>
                        </div>
                      </div>

                      {doc.isOnline ? (
                        <Badge variant="success" size="sm">
                          Online
                        </Badge>
                      ) : (
                        <Badge variant="neutral" size="sm">
                          Scheduled
                        </Badge>
                      )}
                    </div>

                    {/* Metadata & Room */}
                    <div className="text-xs text-on-surface-variant flex flex-col gap-1 pt-1">
                      <div className="flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[15px] text-outline">
                          work_history
                        </span>
                        <span>{doc.experienceYears} years experience</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[15px] text-outline">
                          meeting_room
                        </span>
                        <span>{doc.clinicRoom || 'Room 101'}</span>
                      </div>
                    </div>
                  </div>

                  {/* Pricing & Action */}
                  <div className="mt-4 pt-3 border-t border-outline-variant/20 flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] text-on-surface-variant font-medium">
                        Consultation Fee
                      </span>
                      <span className="font-headline text-sm font-bold text-on-surface">
                        {formatRupees(doc.consultationFee)}
                      </span>
                    </div>

                    <Link to={`/doctors/${doc._id}`} className="w-full">
                      <Button variant="outline" size="sm" className="w-full font-semibold">
                        View profile
                      </Button>
                    </Link>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 4. Specialties Grid */}
      <section
        id="specialties"
        aria-labelledby="specialties-heading"
        className="py-16 bg-surface-container-low border-y border-outline-variant/30"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <span className="font-headline text-xs font-bold text-secondary uppercase tracking-widest">
              Clinical Disciplines
            </span>
            <h2
              id="specialties-heading"
              className="font-headline text-2xl sm:text-3xl font-bold text-on-surface tracking-tight mt-1"
            >
              Explore by Specialty
            </h2>
            <p className="text-xs sm:text-sm text-on-surface-variant mt-2">
              Book dedicated physical consultations across core specialist clinics in Bandra West.
            </p>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
            {SPECIALTIES.map((spec) => (
              <Link
                key={spec.name}
                to={`/doctors?specialty=${encodeURIComponent(spec.name)}`}
                className="p-5 rounded-2xl bg-surface-container-lowest border border-outline-variant/30 hover:border-secondary hover:shadow-clinical-card hover:-translate-y-0.5 transition-all group flex flex-col gap-2 text-left"
              >
                <div className="w-10 h-10 rounded-xl bg-surface-container text-secondary group-hover:bg-secondary group-hover:text-on-secondary flex items-center justify-center transition-colors">
                  <span className="material-symbols-outlined text-2xl">{spec.icon}</span>
                </div>
                <h3 className="font-headline text-sm font-bold text-on-surface group-hover:text-secondary transition-colors mt-1">
                  {spec.name}
                </h3>
                <p className="text-xs text-on-surface-variant leading-relaxed">
                  {spec.description}
                </p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 5. How It Works Section */}
      <section
        id="how-it-works"
        aria-labelledby="how-it-works-heading"
        className="py-16 sm:py-20 bg-background"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <span className="font-headline text-xs font-bold text-secondary uppercase tracking-widest">
              Frictionless Process
            </span>
            <h2
              id="how-it-works-heading"
              className="font-headline text-2xl sm:text-3xl font-bold text-on-surface tracking-tight mt-1"
            >
              How MedConsults Works
            </h2>
            <p className="text-xs sm:text-sm text-on-surface-variant mt-2">
              From choosing your specialist to consulting in person in four transparent steps.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* Step 1 */}
            <div className="p-6 rounded-2xl bg-surface-container-lowest border border-outline-variant/30 flex flex-col gap-3 relative">
              <div className="flex items-center justify-between">
                <span className="font-headline text-2xl font-extrabold text-secondary bg-surface-container px-3 py-1 rounded-xl">
                  01
                </span>
                <span className="material-symbols-outlined text-secondary text-2xl">search</span>
              </div>
              <h3 className="font-headline text-base font-bold text-on-surface">
                Choose a doctor
              </h3>
              <p className="text-xs text-on-surface-variant leading-relaxed">
                Browse our approved specialists by medical discipline or doctor name.
              </p>
            </div>

            {/* Step 2 */}
            <div className="p-6 rounded-2xl bg-surface-container-lowest border border-outline-variant/30 flex flex-col gap-3 relative">
              <div className="flex items-center justify-between">
                <span className="font-headline text-2xl font-extrabold text-secondary bg-surface-container px-3 py-1 rounded-xl">
                  02
                </span>
                <span className="material-symbols-outlined text-secondary text-2xl">
                  calendar_clock
                </span>
              </div>
              <h3 className="font-headline text-base font-bold text-on-surface">
                Pick a slot
              </h3>
              <p className="text-xs text-on-surface-variant leading-relaxed">
                Select a confirmed in-clinic consultation slot that suits your schedule.
              </p>
            </div>

            {/* Step 3 */}
            <div className="p-6 rounded-2xl bg-surface-container-lowest border border-outline-variant/30 flex flex-col gap-3 relative">
              <div className="flex items-center justify-between">
                <span className="font-headline text-2xl font-extrabold text-secondary bg-surface-container px-3 py-1 rounded-xl">
                  03
                </span>
                <span className="material-symbols-outlined text-secondary text-2xl">
                  qr_code_2
                </span>
              </div>
              <h3 className="font-headline text-base font-bold text-on-surface">
                Get your queue pass
              </h3>
              <p className="text-xs text-on-surface-variant leading-relaxed">
                Receive an instant digital OPD token with estimated wait times on your device.
              </p>
            </div>

            {/* Step 4 */}
            <div className="p-6 rounded-2xl bg-surface-container-lowest border border-outline-variant/30 flex flex-col gap-3 relative">
              <div className="flex items-center justify-between">
                <span className="font-headline text-2xl font-extrabold text-secondary bg-surface-container px-3 py-1 rounded-xl">
                  04
                </span>
                <span className="material-symbols-outlined text-secondary text-2xl">
                  payments
                </span>
              </div>
              <h3 className="font-headline text-base font-bold text-on-surface">
                Visit and pay at clinic
              </h3>
              <p className="text-xs text-on-surface-variant leading-relaxed">
                Walk into our Bandra West clinic, complete your consultation, and settle fees at reception.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Clinic Information Card Section */}
      <section
        id="clinic-info"
        aria-labelledby="clinic-info-heading"
        className="py-14 bg-surface-container-low border-t border-outline-variant/30"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="p-8 sm:p-10 rounded-3xl bg-surface-container-lowest border border-outline-variant/30 shadow-clinical-card flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
            <div className="flex flex-col gap-3 max-w-xl">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-secondary">
                <span className="material-symbols-outlined text-base">location_city</span>
                <span>Bandra West Facility</span>
              </div>
              <h2
                id="clinic-info-heading"
                className="font-headline text-2xl sm:text-3xl font-bold text-on-surface tracking-tight"
              >
                {clinicName}
              </h2>
              <p className="text-xs sm:text-sm text-on-surface-variant leading-relaxed">
                Our central facility houses modern consultation suites, in-house ECG and basic diagnostic panels, and a dedicated reception team managing digital and walk-in OPD queues.
              </p>
              <div className="flex flex-col sm:flex-row gap-4 pt-2 text-xs text-on-surface font-medium">
                <div className="flex items-start gap-2">
                  <span className="material-symbols-outlined text-secondary text-base shrink-0 mt-0.5">
                    location_on
                  </span>
                  <span>{clinicAddress}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-secondary text-base shrink-0">
                    call
                  </span>
                  <span>{clinicPhone}</span>
                </div>
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-surface-container-low border border-outline-variant/20 flex flex-col gap-2 shrink-0 w-full lg:w-72">
              <span className="font-headline text-xs font-bold text-on-surface uppercase tracking-wider">
                Operating Schedule
              </span>
              <p className="text-xs text-on-surface-variant leading-relaxed">{clinicHours}</p>
              <div className="mt-2 pt-2 border-t border-outline-variant/20 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                <span className="text-[11px] font-semibold text-on-surface">
                  OPD Desk Open for Walk-Ins
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 7. Final Call to Action Band */}
      <section
        aria-labelledby="cta-heading"
        className="py-16 bg-primary-container text-on-primary relative overflow-hidden"
      >
        <div
          aria-hidden="true"
          className="absolute -bottom-24 -right-24 w-80 h-80 rounded-full bg-secondary/20 blur-[100px] pointer-events-none"
        />
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center relative z-10 flex flex-col items-center gap-6">
          <span className="font-headline text-xs font-bold uppercase tracking-widest text-secondary-fixed">
            Care When You Need It
          </span>
          <h2
            id="cta-heading"
            className="font-headline text-2xl sm:text-4xl font-bold text-on-primary tracking-tight leading-tight"
          >
            Ready to consult with our specialists?
          </h2>
          <p className="text-sm sm:text-base text-on-primary-container max-w-xl leading-relaxed">
            Reserve your in-clinic consultation slot with verified doctors. Pay nothing online and settle charges at the clinic desk.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
            <Link to="/doctors">
              <Button variant="primary" size="lg" className="font-bold shadow-clinical-glow">
                Find a doctor
              </Button>
            </Link>
            <Link to="/sign-up">
              <Button
                variant="outline"
                size="lg"
                className="text-on-primary border-on-primary/30 hover:bg-on-primary/10 font-semibold"
              >
                Create patient account
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
