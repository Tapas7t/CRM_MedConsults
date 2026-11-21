import React, { useState, useEffect, useRef } from 'react';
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

/**
 * Easy Rollback Toggle for "How MedConsults Works" sequential animation.
 * When true: Plays sequential one-by-one reveal animation with S-curve wavy SVG connectors.
 * When false: Renders the exact original static grid layout immediately.
 */
export const ENABLE_STEP_ANIMATION = true;

interface WavyConnectorProps {
  id: string;
  isVisible: boolean;
  delay: number;
}

function WavyConnector({ id, isVisible, delay }: WavyConnectorProps) {
  return (
    <div
      className="hidden lg:flex w-10 h-6 shrink-0 self-center items-center justify-center overflow-visible z-10"
      aria-hidden="true"
    >
      <svg viewBox="0 0 40 24" fill="none" className="w-10 h-6 overflow-visible">
        <defs>
          <linearGradient id={id} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#3FA396" />
            <stop offset="100%" stopColor="#0D3B3E" />
          </linearGradient>
        </defs>
        <path
          d="M 0,12 C 10,4 30,20 40,12"
          stroke={`url(#${id})`}
          strokeWidth="2.5"
          strokeLinecap="round"
          pathLength="100"
          strokeDasharray="100"
          style={{
            strokeDashoffset: isVisible ? 0 : 100,
            transition: isVisible
              ? `stroke-dashoffset 0.5s ease-in-out ${delay}s`
              : 'none',
          }}
        />
      </svg>
    </div>
  );
}

const SPECIALTIES = [
  {
    name: 'Cardiology',
    icon: 'favorite',
    description: 'Preventive cardiology & heart health',
    image: '/specialties/cardiology.jpg',
  },
  {
    name: 'Dermatology',
    icon: 'healing',
    description: 'Clinical skin care & cosmetologist',
    image: '/specialties/dermatology.jpg',
  },
  {
    name: 'Orthopedics',
    icon: 'accessibility_new',
    description: 'Joint preservation & bone care',
    image: '/specialties/orthopedics.jpg',
  },
  {
    name: 'Pediatrics',
    icon: 'child_care',
    description: 'Newborn wellness & child health',
    image: '/specialties/pediatrics.jpg',
  },
  {
    name: 'General Medicine',
    icon: 'medical_services',
    description: 'Chronic metabolic & internal care',
    image: '/specialties/general-medicine.jpg',
  },
  {
    name: 'Gynecology',
    icon: 'female',
    description: 'Women health & maternal care',
    image: '/specialties/gynecology.jpg',
  },
  {
    name: 'ENT',
    icon: 'hearing',
    description: 'Ear, nose, throat & sinus care',
    image: '/specialties/ent.jpg',
  },
  {
    name: 'Neurology',
    icon: 'psychology',
    description: 'Headache, nerve & neurological care',
    image: '/specialties/neurology.jpg',
  },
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

  const stepSectionRef = useRef<HTMLElement>(null);
  const [isStepAnimated, setIsStepAnimated] = useState(false);

  useEffect(() => {
    if (!ENABLE_STEP_ANIMATION) return;
    if (typeof window === 'undefined' || !('IntersectionObserver' in window)) {
      setIsStepAnimated(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setIsStepAnimated(true);
          } else {
            setIsStepAnimated(false);
          }
        });
      },
      { threshold: 0.25 }
    );

    const el = stepSectionRef.current;
    if (el) {
      observer.observe(el);
    }

    return () => {
      if (el) observer.unobserve(el);
      observer.disconnect();
    };
  }, []);

  const getStepCardStyle = (delay: number) => {
    if (!ENABLE_STEP_ANIMATION) return undefined;
    return {
      opacity: isStepAnimated ? 1 : 0,
      transform: isStepAnimated ? 'translateY(0)' : 'translateY(16px)',
      transition: isStepAnimated
        ? `opacity 0.5s cubic-bezier(0.16, 1, 0.3, 1) ${delay}s, transform 0.5s cubic-bezier(0.16, 1, 0.3, 1) ${delay}s`
        : 'none',
    };
  };

  return (
    <div className="flex flex-col w-full">
      {/* 1. Hero Section */}
      <section
        aria-labelledby="hero-heading"
        className="relative bg-gradient-to-b from-white via-[#F8FCFB] to-[#F1F9F6] text-[#0F292B] overflow-hidden pt-12 lg:pt-20 pb-20 lg:pb-28 border-b border-teal-100/60"
      >
        {/* Soft Organic Mint-Teal Radial Gradients */}
        <div
          aria-hidden="true"
          className="absolute -top-32 -left-32 w-96 h-96 rounded-full bg-gradient-to-br from-[#D5F3EC]/60 to-[#B5EAE0]/40 blur-[100px] pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="absolute top-1/4 -right-20 w-[550px] h-[550px] rounded-full bg-gradient-to-bl from-[#D5F3EC]/80 via-[#B5EAE0]/50 to-transparent blur-[120px] pointer-events-none"
        />

        {/* Subtle curve accent along the bottom */}
        <div
          aria-hidden="true"
          className="absolute bottom-0 left-0 right-0 h-8 sm:h-12 overflow-hidden pointer-events-none text-white fill-current opacity-90"
        >
          <svg viewBox="0 0 1200 120" preserveAspectRatio="none" className="w-full h-full">
            <path d="M0,0 C150,90 350,-40 500,60 C650,160 900,10 1200,40 L1200,120 L0,120 Z" />
          </svg>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Left Hero Content */}
            <div className="lg:col-span-7 flex flex-col gap-6">
              {/* Status Badge */}
              <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-teal-50 border border-teal-200/80 text-teal-900 w-fit shadow-xs">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                <span className="font-headline text-xs font-bold uppercase tracking-wider text-[#0D3B3E]">
                  Bandra West Clinic • Live OPD Active
                </span>
              </div>

              {/* Headline */}
              <h1
                id="hero-heading"
                className="font-headline text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-[#0F292B] leading-tight"
              >
                Verified In-Clinic Healthcare,{' '}
                <span className="text-[#3FA396]">
                  reimagined
                </span>{' '}
                for clarity.
              </h1>

              {/* Supporting Sentence */}
              <p className="text-base sm:text-lg text-[#4A6062] max-w-xl leading-relaxed">
                Book a doctor at our Bandra West clinic, pay at the clinic, and get a digital queue pass
              </p>

              {/* Master Search Bar (Elevated Floating Light Bar) */}
              <form
                onSubmit={handleSearchSubmit}
                className="p-2.5 sm:p-3 rounded-2xl bg-white shadow-lg shadow-teal-900/5 border border-teal-100 flex flex-col sm:flex-row items-stretch gap-2.5"
              >
                {/* Specialty Select */}
                <div className="flex-1 flex items-center gap-2.5 px-3.5 py-2.5 bg-teal-50/40 rounded-xl border border-teal-100/80 focus-within:border-[#3FA396] focus-within:ring-2 focus-within:ring-[#3FA396]/20 transition-all">
                  <span className="material-symbols-outlined text-[#3FA396] text-xl">
                    stethoscope
                  </span>
                  <select
                    value={searchSpecialty}
                    onChange={(e) => setSearchSpecialty(e.target.value)}
                    aria-label="Select medical specialty"
                    className="w-full bg-transparent text-[#0F292B] text-xs sm:text-sm font-medium focus:outline-none cursor-pointer [&>option]:bg-white [&>option]:text-[#0F292B]"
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
                <div className="flex-1 flex items-center gap-2.5 px-3.5 py-2.5 bg-teal-50/40 rounded-xl border border-teal-100/80 focus-within:border-[#3FA396] focus-within:ring-2 focus-within:ring-[#3FA396]/20 transition-all">
                  <span className="material-symbols-outlined text-[#3FA396] text-xl">
                    search
                  </span>
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Doctor name or condition"
                    aria-label="Search doctor name or condition"
                    className="w-full bg-transparent text-[#0F292B] placeholder:text-[#4A6062]/60 text-xs sm:text-sm focus:outline-none"
                  />
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  className="rounded-full bg-[#0D3B3E] hover:bg-[#08282A] text-white px-6 py-2.5 shadow-sm hover:shadow-md font-bold shrink-0 whitespace-nowrap"
                >
                  Find Doctors
                </Button>
              </form>

              {/* Action Buttons (Pill-shaped) */}
              <div className="flex flex-wrap items-center gap-4 pt-2">
                <Link to="/doctors">
                  <Button
                    variant="primary"
                    size="lg"
                    className="rounded-full bg-[#0D3B3E] hover:bg-[#08282A] text-white px-7 py-3.5 shadow-md shadow-teal-900/10 hover:shadow-lg hover:-translate-y-0.5 font-bold transition-all"
                  >
                    <span className="material-symbols-outlined text-[20px]">search</span>
                    <span>Find a doctor</span>
                  </Button>
                </Link>
                <Link to="/sign-up">
                  <Button
                    variant="outline"
                    size="lg"
                    className="rounded-full bg-white hover:bg-teal-50/60 border border-slate-200 text-[#0D3B3E] hover:border-[#3FA396] px-7 py-3.5 shadow-xs hover:shadow-sm font-semibold transition-all"
                  >
                    <span className="material-symbols-outlined text-[20px]">person_add</span>
                    <span>Create patient account</span>
                  </Button>
                </Link>
              </div>
            </div>

            {/* Right: Digital OPD Queue Pass UI Showcase */}
            <div className="lg:col-span-5 flex items-center justify-center pt-6 lg:pt-0">
              <div className="relative w-full max-w-sm sm:max-w-md pt-2">
                {/* Glowing mint-teal ambient backdrop */}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-tr from-[#D5F3EC]/80 to-[#B5EAE0]/50 rounded-3xl blur-2xl transform rotate-1 scale-95 opacity-80 pointer-events-none"
                />

                {/* Floating Glass Badges */}
                <div
                  aria-hidden="true"
                  className="absolute -top-3 -right-3 w-11 h-11 rounded-full bg-white/90 backdrop-blur-md border border-teal-100 shadow-md flex items-center justify-center text-[#3FA396] pointer-events-none z-20"
                >
                  <span className="material-symbols-outlined text-lg">health_and_safety</span>
                </div>
                <div
                  aria-hidden="true"
                  className="absolute -bottom-3 -left-3 w-10 h-10 rounded-full bg-white/90 backdrop-blur-md border border-teal-100 shadow-md flex items-center justify-center text-[#0D3B3E] pointer-events-none z-20"
                >
                  <span className="material-symbols-outlined text-base">verified</span>
                </div>

                {/* Card Container */}
                <div className="relative z-10 p-6 sm:p-7 rounded-2xl bg-white/95 backdrop-blur-md border border-teal-100/80 shadow-2xl shadow-teal-900/10 flex flex-col gap-4 text-[#0F292B] transition-transform duration-300 hover:scale-[1.01]">
                  {/* Card Top: Header & Live Indicator */}
                  <div className="flex items-center justify-between pb-3.5 border-b border-teal-100/70 relative z-10">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-[#0D3B3E] text-white flex items-center justify-center font-bold text-xs shadow-xs">
                        MC
                      </div>
                      <div>
                        <p className="text-xs font-bold text-[#0F292B] leading-tight">
                          Digital OPD Queue Pass
                        </p>
                        <p className="text-[10px] text-[#4A6062]">
                          Bandra West Clinic Desk
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-800 text-[10px] font-bold">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      <span>Confirmed</span>
                    </div>
                  </div>

                  {/* Card Middle: Token & Wait Time */}
                  <div className="flex items-baseline justify-between py-2 relative z-10">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-[#4A6062] tracking-wider">
                        Assigned Token
                      </span>
                      <div className="font-headline text-4xl sm:text-5xl font-extrabold text-[#0D3B3E] tracking-tight">
                        Token #04
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] uppercase font-bold text-[#4A6062] tracking-wider">
                        Est. Wait Time
                      </span>
                      <div className="font-headline text-xl sm:text-2xl font-bold text-[#3FA396]">
                        ~12 mins
                      </div>
                    </div>
                  </div>

                  {/* Card Details: Doctor & Room */}
                  <div className="p-3.5 rounded-xl bg-teal-50/50 border border-teal-100/70 flex flex-col gap-1 relative z-10">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#0F292B]">Dr. Rajesh Kulkarni</span>
                      <span className="text-[#3FA396] text-[11px] font-semibold bg-white px-2 py-0.5 rounded-md border border-teal-100">
                        Room 101
                      </span>
                    </div>
                    <p className="text-[11px] text-[#4A6062]">
                      Cardiology • In-Clinic Consultation
                    </p>
                  </div>

                  {/* Decorative Geometric SVG Code (No external images) */}
                  <div className="flex items-center justify-between pt-3 border-t border-teal-100/70 relative z-10">
                    <div className="flex items-center gap-2.5">
                      <svg
                        className="w-10 h-10 text-[#0D3B3E]"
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
                        <span className="font-mono text-xs font-bold text-[#0F292B] tracking-wider">
                          APT-8X92KM
                        </span>
                        <span className="text-[10px] text-[#4A6062]">
                          Scan at reception desk
                        </span>
                      </div>
                    </div>

                    <span className="px-3 py-1.5 rounded-full bg-teal-100/70 border border-teal-200/60 text-[10px] font-bold text-[#0D3B3E]">
                      Pay at clinic
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Four-Point Trust Strip */}
      <section
        aria-labelledby="trust-strip-heading"
        className="py-16 bg-[#F4FBF9] border-b border-teal-100/60"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 id="trust-strip-heading" className="sr-only">
            Core Clinic Principles
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* 1. Pay at the clinic */}
            <Card variant="default" padding="lg" className="flex flex-col gap-2.5">
              <div className="w-12 h-12 rounded-xl bg-teal-50 border border-teal-100 text-[#0D3B3E] flex items-center justify-center mb-1">
                <span className="material-symbols-outlined text-2xl">price_check</span>
              </div>
              <h3 className="font-headline text-base font-bold text-[#0F292B]">
                Pay at the clinic
              </h3>
              <p className="text-xs text-[#4A6062] leading-relaxed">
                Zero booking fees and no advance payment barriers. Settle doctor consultation charges directly at reception.
              </p>
            </Card>

            {/* 2. Slot locking */}
            <Card variant="default" padding="lg" className="flex flex-col gap-2.5">
              <div className="w-12 h-12 rounded-xl bg-teal-50 border border-teal-100 text-[#0D3B3E] flex items-center justify-center mb-1">
                <span className="material-symbols-outlined text-2xl">event_available</span>
              </div>
              <h3 className="font-headline text-base font-bold text-[#0F292B]">
                Slot locking
              </h3>
              <p className="text-xs text-[#4A6062] leading-relaxed">
                Instant confirmed slot reservation so nobody double-books your preferred consultation time.
              </p>
            </Card>

            {/* 3. Digital OPD queue pass */}
            <Card variant="default" padding="lg" className="flex flex-col gap-2.5">
              <div className="w-12 h-12 rounded-xl bg-teal-50 border border-teal-100 text-[#0D3B3E] flex items-center justify-center mb-1">
                <span className="material-symbols-outlined text-2xl">confirmation_number</span>
              </div>
              <h3 className="font-headline text-base font-bold text-[#0F292B]">
                Digital OPD queue pass
              </h3>
              <p className="text-xs text-[#4A6062] leading-relaxed">
                Receive a sequential daily token with estimated wait times directly on your device.
              </p>
            </Card>

            {/* 4. In-clinic care only */}
            <Card variant="default" padding="lg" className="flex flex-col gap-2.5">
              <div className="w-12 h-12 rounded-xl bg-teal-50 border border-teal-100 text-[#0D3B3E] flex items-center justify-center mb-1">
                <span className="material-symbols-outlined text-2xl">stethoscope</span>
              </div>
              <h3 className="font-headline text-base font-bold text-[#0F292B]">
                In-clinic care only
              </h3>
              <p className="text-xs text-[#4A6062] leading-relaxed">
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
        className="py-16 sm:py-20 bg-white"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-teal-50 border border-teal-200/60 text-[#0D3B3E] text-xs font-bold uppercase tracking-wider mb-2">
                <span className="material-symbols-outlined text-sm text-[#3FA396]">hub</span>
                <span>Bandra West Clinic</span>
              </div>
              <h2
                id="available-doctors-heading"
                className="font-headline text-2xl sm:text-3xl font-bold text-[#0F292B] tracking-tight"
              >
                Available Doctors
              </h2>
              <p className="text-xs sm:text-sm text-[#4A6062] mt-1">
                Approved clinicians offering in-clinic consultation slots this week.
              </p>
            </div>

            <Link
              to="/doctors"
              className="inline-flex items-center gap-1 text-xs font-bold text-[#3FA396] hover:text-[#0D3B3E] transition-colors"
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
                  className="p-5 rounded-2xl bg-white border border-teal-100 flex flex-col gap-4 shadow-xs"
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
              <h3 className="font-headline text-base font-bold text-[#0F292B]">
                Unable to load doctors
              </h3>
              <p className="text-xs text-[#4A6062]">
                Could not retrieve available doctors at this time.
              </p>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => refetchDoctors()}
                className="rounded-full"
              >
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
                  className="rounded-full"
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
                  variant="default"
                  padding="md"
                  className="flex flex-col justify-between hover:-translate-y-1 hover:border-[#3FA396]/50 transition-all"
                >
                  <div className="flex flex-col gap-3">
                    {/* Header: Avatar, Name & Online Badge */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar name={doc.name} size="md" />
                        <div className="flex flex-col min-w-0">
                          <h3 className="font-headline text-sm font-bold text-[#0F292B] truncate">
                            {doc.name}
                          </h3>
                          <span className="text-xs font-semibold text-[#3FA396] truncate">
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
                    <div className="text-xs text-[#4A6062] flex flex-col gap-1 pt-1">
                      <div className="flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[15px] text-[#3FA396]">
                          work_history
                        </span>
                        <span>{doc.experienceYears} years experience</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[15px] text-[#3FA396]">
                          meeting_room
                        </span>
                        <span>{doc.clinicRoom || 'Room 101'}</span>
                      </div>
                    </div>
                  </div>

                  {/* Pricing & Action */}
                  <div className="mt-4 pt-3 border-t border-teal-100/70 flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] text-[#4A6062] font-medium">
                        Consultation Fee
                      </span>
                      <span className="font-headline text-sm font-bold text-[#0D3B3E]">
                        {formatRupees(doc.consultationFee)}
                      </span>
                    </div>

                    <Link to={`/doctors/${doc._id}`} className="w-full">
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full rounded-full border-teal-200 text-[#0D3B3E] hover:bg-teal-50 font-semibold"
                      >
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
        className="py-16 bg-[#F4FBF9] border-y border-teal-100/60"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <span className="font-headline text-xs font-bold text-[#3FA396] uppercase tracking-widest">
              Clinical Disciplines
            </span>
            <h2
              id="specialties-heading"
              className="font-headline text-2xl sm:text-3xl font-bold text-[#0F292B] tracking-tight mt-1"
            >
              Explore by Specialty
            </h2>
            <p className="text-xs sm:text-sm text-[#4A6062] mt-2">
              Book dedicated physical consultations across core specialist clinics in Bandra West.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
            {SPECIALTIES.map((spec) => (
              <Link
                key={spec.name}
                to={`/doctors?specialty=${encodeURIComponent(spec.name)}`}
                className="rounded-2xl bg-white border border-teal-100/80 hover:border-[#3FA396] hover:shadow-md hover:-translate-y-0.5 transition-all group overflow-hidden flex flex-col text-left"
              >
                {/* Photo Top */}
                <div className="h-40 w-full overflow-hidden bg-teal-50/60 relative">
                  <img
                    src={spec.image}
                    alt={`${spec.name} specialist`}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-300"
                    onError={(e) => {
                      const target = e.currentTarget;
                      target.style.display = 'none';
                      if (target.parentElement) {
                        target.parentElement.classList.add('bg-gradient-to-br', 'from-teal-50', 'to-teal-100/60');
                      }
                    }}
                  />
                </div>

                {/* Text Bottom */}
                <div className="p-4 sm:p-5 flex flex-col gap-1.5 flex-1 justify-between">
                  <div>
                    <h3 className="font-headline text-sm sm:text-base font-bold text-[#0F292B] group-hover:text-[#3FA396] transition-colors">
                      {spec.name}
                    </h3>
                    <p className="text-xs text-[#4A6062] leading-relaxed mt-1">
                      {spec.description}
                    </p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 5. How It Works Section */}
      <section
        id="how-it-works"
        ref={stepSectionRef}
        aria-labelledby="how-it-works-heading"
        className="py-16 sm:py-20 bg-white"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <span className="font-headline text-xs font-bold text-[#3FA396] uppercase tracking-widest">
              Frictionless Process
            </span>
            <h2
              id="how-it-works-heading"
              className="font-headline text-2xl sm:text-3xl font-bold text-[#0F292B] tracking-tight mt-1"
            >
              How MedConsults Works
            </h2>
            <p className="text-xs sm:text-sm text-[#4A6062] mt-2">
              From choosing your specialist to consulting in person in four transparent steps.
            </p>
          </div>

          {ENABLE_STEP_ANIMATION ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-row items-stretch justify-between gap-6 lg:gap-0">
              {/* Step 1 */}
              <div
                style={getStepCardStyle(0.0)}
                className="w-full lg:flex-1 p-6 rounded-2xl bg-[#F8FCFB] border border-teal-100/70 hover:border-teal-200 transition-all flex flex-col gap-3 relative shadow-xs min-h-[220px]"
              >
                <div className="flex items-center justify-between">
                  <span className="font-headline text-2xl font-extrabold text-[#0D3B3E] bg-teal-50 border border-teal-100 px-3 py-1 rounded-xl">
                    01
                  </span>
                  <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full border border-teal-100 shadow-sm overflow-hidden bg-[#E6F6F3] shrink-0">
                    <img
                      src="/steps/step-doctor.jpg"
                      alt="Choose a doctor"
                      loading="lazy"
                      className="w-full h-full object-cover object-center"
                    />
                  </div>
                </div>
                <h3 className="font-headline text-base font-bold text-[#0F292B]">
                  Choose a doctor
                </h3>
                <p className="text-xs text-[#4A6062] leading-relaxed">
                  Browse our approved specialists by medical discipline or doctor name.
                </p>
              </div>

              {/* Wavy SVG Connector 1 */}
              <WavyConnector id="step-wave-1" isVisible={isStepAnimated} delay={0.5} />

              {/* Step 2 */}
              <div
                style={getStepCardStyle(1.0)}
                className="w-full lg:flex-1 p-6 rounded-2xl bg-[#F8FCFB] border border-teal-100/70 hover:border-teal-200 transition-all flex flex-col gap-3 relative shadow-xs min-h-[220px]"
              >
                <div className="flex items-center justify-between">
                  <span className="font-headline text-2xl font-extrabold text-[#0D3B3E] bg-teal-50 border border-teal-100 px-3 py-1 rounded-xl">
                    02
                  </span>
                  <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full border border-teal-100 shadow-sm overflow-hidden bg-[#E6F6F3] shrink-0">
                    <img
                      src="/steps/step-slot.jpg"
                      alt="Pick a slot"
                      loading="lazy"
                      className="w-full h-full object-cover object-center"
                    />
                  </div>
                </div>
                <h3 className="font-headline text-base font-bold text-[#0F292B]">
                  Pick a slot
                </h3>
                <p className="text-xs text-[#4A6062] leading-relaxed">
                  Select a confirmed in-clinic consultation slot that suits your schedule.
                </p>
              </div>

              {/* Wavy SVG Connector 2 */}
              <WavyConnector id="step-wave-2" isVisible={isStepAnimated} delay={1.5} />

              {/* Step 3 */}
              <div
                style={getStepCardStyle(2.0)}
                className="w-full lg:flex-1 p-6 rounded-2xl bg-[#F8FCFB] border border-teal-100/70 hover:border-teal-200 transition-all flex flex-col gap-3 relative shadow-xs min-h-[220px]"
              >
                <div className="flex items-center justify-between">
                  <span className="font-headline text-2xl font-extrabold text-[#0D3B3E] bg-teal-50 border border-teal-100 px-3 py-1 rounded-xl">
                    03
                  </span>
                  <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full border border-teal-100 shadow-sm overflow-hidden bg-[#E6F6F3] shrink-0">
                    <img
                      src="/steps/step-queue.jpg"
                      alt="Get your queue pass"
                      loading="lazy"
                      className="w-full h-full object-cover object-center"
                    />
                  </div>
                </div>
                <h3 className="font-headline text-base font-bold text-[#0F292B]">
                  Get your queue pass
                </h3>
                <p className="text-xs text-[#4A6062] leading-relaxed">
                  Receive an instant digital OPD token with estimated wait times on your device.
                </p>
              </div>

              {/* Wavy SVG Connector 3 */}
              <WavyConnector id="step-wave-3" isVisible={isStepAnimated} delay={2.5} />

              {/* Step 4 */}
              <div
                style={getStepCardStyle(3.0)}
                className="w-full lg:flex-1 p-6 rounded-2xl bg-[#F8FCFB] border border-teal-100/70 hover:border-teal-200 transition-all flex flex-col gap-3 relative shadow-xs min-h-[220px]"
              >
                <div className="flex items-center justify-between">
                  <span className="font-headline text-2xl font-extrabold text-[#0D3B3E] bg-teal-50 border border-teal-100 px-3 py-1 rounded-xl">
                    04
                  </span>
                  <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full border border-teal-100 shadow-sm overflow-hidden bg-[#E6F6F3] shrink-0">
                    <img
                      src="/steps/step-pay.jpg"
                      alt="Visit and pay at clinic"
                      loading="lazy"
                      className="w-full h-full object-cover object-center"
                    />
                  </div>
                </div>
                <h3 className="font-headline text-base font-bold text-[#0F292B]">
                  Visit and pay at clinic
                </h3>
                <p className="text-xs text-[#4A6062] leading-relaxed">
                  Walk into our Bandra West clinic, complete your consultation, and settle fees at reception.
                </p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {/* Step 1 */}
              <div className="p-6 rounded-2xl bg-[#F8FCFB] border border-teal-100/70 hover:border-teal-200 transition-all flex flex-col gap-3 relative shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="font-headline text-2xl font-extrabold text-[#0D3B3E] bg-teal-50 border border-teal-100 px-3 py-1 rounded-xl">
                    01
                  </span>
                  <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full border border-teal-100 shadow-sm overflow-hidden bg-[#E6F6F3] shrink-0">
                    <img
                      src="/steps/step-doctor.jpg"
                      alt="Choose a doctor"
                      loading="lazy"
                      className="w-full h-full object-cover object-center"
                    />
                  </div>
                </div>
                <h3 className="font-headline text-base font-bold text-[#0F292B]">
                  Choose a doctor
                </h3>
                <p className="text-xs text-[#4A6062] leading-relaxed">
                  Browse our approved specialists by medical discipline or doctor name.
                </p>
              </div>

              {/* Step 2 */}
              <div className="p-6 rounded-2xl bg-[#F8FCFB] border border-teal-100/70 hover:border-teal-200 transition-all flex flex-col gap-3 relative shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="font-headline text-2xl font-extrabold text-[#0D3B3E] bg-teal-50 border border-teal-100 px-3 py-1 rounded-xl">
                    02
                  </span>
                  <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full border border-teal-100 shadow-sm overflow-hidden bg-[#E6F6F3] shrink-0">
                    <img
                      src="/steps/step-slot.jpg"
                      alt="Pick a slot"
                      loading="lazy"
                      className="w-full h-full object-cover object-center"
                    />
                  </div>
                </div>
                <h3 className="font-headline text-base font-bold text-[#0F292B]">
                  Pick a slot
                </h3>
                <p className="text-xs text-[#4A6062] leading-relaxed">
                  Select a confirmed in-clinic consultation slot that suits your schedule.
                </p>
              </div>

              {/* Step 3 */}
              <div className="p-6 rounded-2xl bg-[#F8FCFB] border border-teal-100/70 hover:border-teal-200 transition-all flex flex-col gap-3 relative shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="font-headline text-2xl font-extrabold text-[#0D3B3E] bg-teal-50 border border-teal-100 px-3 py-1 rounded-xl">
                    03
                  </span>
                  <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full border border-teal-100 shadow-sm overflow-hidden bg-[#E6F6F3] shrink-0">
                    <img
                      src="/steps/step-queue.jpg"
                      alt="Get your queue pass"
                      loading="lazy"
                      className="w-full h-full object-cover object-center"
                    />
                  </div>
                </div>
                <h3 className="font-headline text-base font-bold text-[#0F292B]">
                  Get your queue pass
                </h3>
                <p className="text-xs text-[#4A6062] leading-relaxed">
                  Receive an instant digital OPD token with estimated wait times on your device.
                </p>
              </div>

              {/* Step 4 */}
              <div className="p-6 rounded-2xl bg-[#F8FCFB] border border-teal-100/70 hover:border-teal-200 transition-all flex flex-col gap-3 relative shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="font-headline text-2xl font-extrabold text-[#0D3B3E] bg-teal-50 border border-teal-100 px-3 py-1 rounded-xl">
                    04
                  </span>
                  <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full border border-teal-100 shadow-sm overflow-hidden bg-[#E6F6F3] shrink-0">
                    <img
                      src="/steps/step-pay.jpg"
                      alt="Visit and pay at clinic"
                      loading="lazy"
                      className="w-full h-full object-cover object-center"
                    />
                  </div>
                </div>
                <h3 className="font-headline text-base font-bold text-[#0F292B]">
                  Visit and pay at clinic
                </h3>
                <p className="text-xs text-[#4A6062] leading-relaxed">
                  Walk into our Bandra West clinic, complete your consultation, and settle fees at reception.
                </p>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 6. Clinic Information Card Section */}
      <section
        id="clinic-info"
        aria-labelledby="clinic-info-heading"
        className="py-14 bg-[#F4FBF9] border-t border-teal-100/60"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="p-8 sm:p-10 rounded-3xl bg-white border border-teal-100/80 shadow-md flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
            <div className="flex flex-col gap-3 max-w-xl">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#3FA396]">
                <span className="material-symbols-outlined text-base">location_city</span>
                <span>Bandra West Facility</span>
              </div>
              <h2
                id="clinic-info-heading"
                className="font-headline text-2xl sm:text-3xl font-bold text-[#0F292B] tracking-tight"
              >
                {clinicName}
              </h2>
              <p className="text-xs sm:text-sm text-[#4A6062] leading-relaxed">
                Our central facility houses modern consultation suites, in-house ECG and basic diagnostic panels, and a dedicated reception team managing digital and walk-in OPD queues.
              </p>
              <div className="flex flex-col sm:flex-row gap-4 pt-2 text-xs text-[#0F292B] font-medium">
                <div className="flex items-start gap-2">
                  <span className="material-symbols-outlined text-[#3FA396] text-base shrink-0 mt-0.5">
                    location_on
                  </span>
                  <span>{clinicAddress}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[#3FA396] text-base shrink-0">
                    call
                  </span>
                  <span>{clinicPhone}</span>
                </div>
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-teal-50/50 border border-teal-100 flex flex-col gap-2 shrink-0 w-full lg:w-72 shadow-xs">
              <span className="font-headline text-xs font-bold text-[#0F292B] uppercase tracking-wider">
                Operating Schedule
              </span>
              <p className="text-xs text-[#4A6062] leading-relaxed">{clinicHours}</p>
              <div className="mt-2 pt-2 border-t border-teal-100 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                <span className="text-[11px] font-semibold text-[#0D3B3E]">
                  OPD Desk Open for Walk-Ins
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 7. Medical Integrity & Clinic Efficiency (Matches UI Reference Image 2) */}
      <section
        id="medical-integrity"
        aria-labelledby="integrity-heading"
        className="py-16 bg-[#F4FBF9] text-[#0F292B] border-t border-teal-100/60"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <span className="font-headline text-xs font-bold uppercase tracking-widest text-[#3FA396]">
              Built For Integrity
            </span>
            <h2
              id="integrity-heading"
              className="font-headline text-2xl sm:text-4xl font-bold text-[#0F292B] tracking-tight mt-2"
            >
              Engineered for medical integrity and clinic efficiency
            </h2>
            <p className="text-sm sm:text-base text-[#4A6062] mt-2 leading-relaxed">
              Clinical authority meets modern operational systems designed to respect both doctor time and patient well-being.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Feature 1 */}
            <div className="p-7 rounded-2xl bg-white border border-teal-100/90 shadow-sm hover:shadow-md transition-shadow flex flex-col gap-4">
              <div className="w-12 h-12 rounded-xl bg-teal-50 border border-teal-200/80 flex items-center justify-center text-[#3FA396] shadow-xs">
                <span className="material-symbols-outlined text-2xl">verified_user</span>
              </div>
              <h3 className="font-headline text-lg font-bold text-[#0F292B]">
                Rigorous Medical Council Verification
              </h3>
              <p className="text-xs sm:text-sm text-[#4A6062] leading-relaxed">
                Every doctor's state medical council registration and super-specialty credential is independently audited before listing. We eliminate unqualified practice claims.
              </p>
            </div>

            {/* Feature 2 */}
            <div className="p-7 rounded-2xl bg-white border border-teal-100/90 shadow-sm hover:shadow-md transition-shadow flex flex-col gap-4">
              <div className="w-12 h-12 rounded-xl bg-teal-50 border border-teal-200/80 flex items-center justify-center text-[#3FA396] shadow-xs">
                <span className="material-symbols-outlined text-2xl">radar</span>
              </div>
              <h3 className="font-headline text-lg font-bold text-[#0F292B]">
                Live OPD Wait Time Radar
              </h3>
              <p className="text-xs sm:text-sm text-[#4A6062] leading-relaxed">
                Eliminates overcrowded, stressful waiting rooms with calibrated patient arrival windows that intelligently adapt as consultations progress through the day.
              </p>
            </div>

            {/* Feature 3 */}
            <div className="p-7 rounded-2xl bg-white border border-teal-100/90 shadow-sm hover:shadow-md transition-shadow flex flex-col gap-4">
              <div className="w-12 h-12 rounded-xl bg-teal-50 border border-teal-200/80 flex items-center justify-center text-[#3FA396] shadow-xs">
                <span className="material-symbols-outlined text-2xl">currency_rupee</span>
              </div>
              <h3 className="font-headline text-lg font-bold text-[#0F292B]">
                Transparent Fee Architecture
              </h3>
              <p className="text-xs sm:text-sm text-[#4A6062] leading-relaxed">
                Exact consultation charges are shown upfront with absolute zero markup. What the doctor charges at their clinic desk is precisely what you pay in person.
              </p>
            </div>
          </div>

          {/* Pay at Clinic Guarantee Trust Bar */}
          <div className="mt-8 p-6 rounded-2xl bg-white border border-teal-100/90 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-full bg-teal-50 border border-teal-200/80 flex items-center justify-center text-[#3FA396] shrink-0">
                <span className="material-symbols-outlined text-xl">shield</span>
              </div>
              <div>
                <h4 className="font-headline text-sm font-bold text-[#0F292B]">
                  Pay at Clinic Guarantee
                </h4>
                <p className="text-xs text-[#4A6062]">
                  Zero prepayments. Zero cancellation penalties. Cancel or reschedule freely.
                </p>
              </div>
            </div>
            <Link to="/doctors">
              <button
                type="button"
                className="px-5 py-2.5 rounded-full bg-[#0D3B3E] hover:bg-[#08282A] text-white text-xs font-bold transition-all shadow-xs hover:shadow-md shrink-0 cursor-pointer"
              >
                Learn More About Verification
              </button>
            </Link>
          </div>
        </div>
      </section>

      {/* 8. Interactive Experience Switcher Bar (Matches Image 2) */}
      <section
        id="interactive-experience"
        aria-labelledby="interactive-heading"
        className="py-8 bg-white border-t border-teal-100/60"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="p-6 sm:p-8 rounded-2xl bg-[#F4FBF9] border border-teal-100/90 shadow-sm flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
            <div className="flex flex-col gap-1.5">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#3FA396]">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                <span>Interactive Experience</span>
              </div>
              <h3
                id="interactive-heading"
                className="font-headline text-lg sm:text-xl font-bold text-[#0F292B]"
              >
                Experience the verified healthcare ecosystem
              </h3>
              <p className="text-xs sm:text-sm text-[#4A6062]">
                Instantly toggle between patient scheduling, clinician suite, and operations control.
              </p>
            </div>

            {/* Segmented Switcher Controls */}
            <div className="flex items-center gap-1.5 bg-white p-1.5 rounded-full border border-teal-100 shadow-xs shrink-0">
              <Link
                to="/doctors"
                className="px-4 py-2 rounded-full text-xs font-bold bg-[#0D3B3E] text-white shadow-xs transition-all"
              >
                Patient View
              </Link>
              <Link
                to="/team/sign-in"
                className="px-4 py-2 rounded-full text-xs font-semibold text-[#4A6062] hover:text-[#0D3B3E] hover:bg-teal-50 transition-all"
              >
                Doctor Suite
              </Link>
              <Link
                to="/team/sign-in"
                className="px-4 py-2 rounded-full text-xs font-semibold text-[#4A6062] hover:text-[#0D3B3E] hover:bg-teal-50 transition-all"
              >
                Admin Console
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
