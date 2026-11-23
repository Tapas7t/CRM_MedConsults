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
import { ParallaxScene } from '../../components/ParallaxScene';
import { QueuePass } from '../../components/QueuePass';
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

  const heroSectionRef = useRef<HTMLElement>(null);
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
        ref={heroSectionRef}
        aria-labelledby="hero-heading"
        className="relative bg-gradient-to-b from-white via-[#F8FCFB] to-[#F1F9F6] text-[#0F292B] overflow-hidden pt-10 sm:pt-12 lg:pt-14 pb-14 sm:pb-16 lg:pb-20"
      >
        {/* Soft Organic Mint-Teal Diffused Aura */}
        <div
          aria-hidden="true"
          className="absolute -top-32 -left-32 w-96 h-96 rounded-full bg-gradient-to-br from-[#D5F3EC]/50 to-[#B5EAE0]/30 blur-[100px] pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="absolute -top-10 -right-20 w-[650px] h-[650px] rounded-full bg-gradient-to-bl from-[#D5F3EC]/60 via-[#E6F8F3]/30 to-transparent blur-[140px] pointer-events-none"
        />

        {/* Soft bottom edge transition into trust strip */}
        <div
          aria-hidden="true"
          className="absolute bottom-0 left-0 right-0 h-12 bg-gradient-to-t from-[#F4FBF9] to-transparent pointer-events-none z-10"
        />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-8 items-center">
            {/* Left Hero Content */}
            <div className="lg:col-span-5 flex flex-col gap-6 pt-2 pb-6 lg:pb-8">
              {/* Eyebrow Pill */}
              <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-teal-50 border border-teal-200/80 text-teal-900 w-fit shadow-xs">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping motion-reduce:animate-none" />
                <span className="font-headline text-xs font-bold uppercase tracking-wider text-[#0D3B3E]">
                  YOUR HEALTH, OUR PRIORITY
                </span>
              </div>

              {/* Headline */}
              <h1
                id="hero-heading"
                className="font-display text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tight text-[#0F292B] leading-[1.12]"
              >
                Healthcare, made simpler.
                <br />
                <span className="italic text-[#3FA396]">
                  Care that connects.
                </span>
              </h1>

              {/* Supporting Sentence */}
              <p className="text-base sm:text-lg text-[#4A6062] max-w-xl leading-relaxed">
                Discover trusted doctors, book appointments, and experience a more connected approach to in-clinic healthcare.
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

              {/* Digital OPD Queue Pass Preview */}
              <div className="w-fit max-w-xs sm:max-w-sm pt-2">
                <QueuePass
                  variant="compact"
                  token={4}
                  appointmentCode="APT-8X92KM"
                  estimatedWait="~12 min wait"
                  status="Confirmed"
                />
              </div>
            </div>

            {/* Right: Layered 3D Parallax Scene Showcase */}
            <div className="lg:col-span-7 flex items-center justify-center pt-6 lg:pt-0 overflow-visible">
              <ParallaxScene heroRef={heroSectionRef} />
            </div>
          </div>
        </div>
      </section>

      {/* 2. Four-Point Trust Strip */}
      <section
        aria-labelledby="trust-strip-heading"
        className="py-14 sm:py-20 bg-[#F4FBF9] border-b border-teal-100/60"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Architectural Dark Container Box */}
          <div className="rounded-[28px] sm:rounded-[36px] bg-[#0A2527] architectural-grid border border-white/10 shadow-2xl p-6 sm:p-10 lg:p-12 relative overflow-hidden text-white">
            {/* Soft Ambient Corner Glow */}
            <div
              aria-hidden="true"
              className="absolute -top-24 -right-24 w-80 h-80 rounded-full bg-teal-500/10 blur-[90px] pointer-events-none"
            />
            <div
              aria-hidden="true"
              className="absolute -bottom-24 -left-24 w-80 h-80 rounded-full bg-emerald-500/10 blur-[90px] pointer-events-none"
            />

            {/* Centered Heading Block Inside the Box */}
            <div className="mb-10 sm:mb-12 text-center max-w-2xl mx-auto relative z-10">
              <h2
                id="trust-strip-heading"
                className="font-display text-3xl sm:text-4xl lg:text-5xl font-semibold text-white tracking-tight"
              >
                Why Choose Us?
              </h2>
              <p className="mt-3 text-sm sm:text-base text-white/70 leading-relaxed">
                Transparent doctor consultations, confirmed token reservations, and digital queue passes without hidden fees.
              </p>
            </div>

            {/* 4 Cards Grid inside the Architectural Box */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5 relative z-10">
              {/* 1. Pay at the clinic */}
              <div className="rounded-2xl bg-white/[0.04] backdrop-blur-md border border-white/10 hover:border-[#3FA396]/60 hover:bg-white/[0.07] transition-all duration-300 overflow-hidden flex flex-col group hover:-translate-y-1 hover:shadow-xl">
                <div className="relative w-full aspect-[16/10] overflow-hidden bg-teal-950/40">
                  <img
                    src="/trust/pay-at-clinic.jpg"
                    alt="Doctor desk with clinic receipt and stethoscope"
                    width={640}
                    height={384}
                    loading="lazy"
                    className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0A2527]/90 via-[#0A2527]/20 to-transparent" />
                  {/* Floating Badges */}
                  <div className="absolute top-3 left-3 w-7 h-7 rounded-lg bg-black/50 backdrop-blur-md border border-white/20 flex items-center justify-center text-teal-300 shadow-xs">
                    <span className="material-symbols-outlined text-[15px]">payments</span>
                  </div>
                  <div className="absolute top-3 right-3 px-2 py-0.5 rounded-full bg-black/50 backdrop-blur-md border border-white/20 text-[9px] font-mono tracking-wider text-white/90 uppercase">
                    Zero Advance
                  </div>
                </div>
                <div className="p-4 sm:p-5 flex flex-col gap-2 flex-1 justify-between">
                  <div>
                    <span className="font-display text-2xl font-light text-[#3FA396] block mb-1">
                      01
                    </span>
                    <h3 className="font-display text-base sm:text-lg font-semibold text-white tracking-tight group-hover:text-[#3FA396] transition-colors">
                      Pay At The Clinic
                    </h3>
                  </div>
                  <p className="text-xs text-white/70 leading-relaxed mt-1">
                    Direct doctor standard pricing. Zero booking fees and no advance payment barriers. Settle directly at reception.
                  </p>
                </div>
              </div>

              {/* 2. Slot locking */}
              <div className="rounded-2xl bg-white/[0.04] backdrop-blur-md border border-white/10 hover:border-[#3FA396]/60 hover:bg-white/[0.07] transition-all duration-300 overflow-hidden flex flex-col group hover:-translate-y-1 hover:shadow-xl">
                <div className="relative w-full aspect-[16/10] overflow-hidden bg-teal-950/40">
                  <img
                    src="/trust/slot-locking.jpg"
                    alt="Patient smartphone showing confirmed appointment slot"
                    width={640}
                    height={384}
                    loading="lazy"
                    className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0A2527]/90 via-[#0A2527]/20 to-transparent" />
                  {/* Floating Badges */}
                  <div className="absolute top-3 left-3 w-7 h-7 rounded-lg bg-black/50 backdrop-blur-md border border-white/20 flex items-center justify-center text-teal-300 shadow-xs">
                    <span className="material-symbols-outlined text-[15px]">lock_clock</span>
                  </div>
                  <div className="absolute top-3 right-3 px-2 py-0.5 rounded-full bg-black/50 backdrop-blur-md border border-white/20 text-[9px] font-mono tracking-wider text-white/90 uppercase">
                    Guaranteed Slot
                  </div>
                </div>
                <div className="p-4 sm:p-5 flex flex-col gap-2 flex-1 justify-between">
                  <div>
                    <span className="font-display text-2xl font-light text-[#3FA396] block mb-1">
                      02
                    </span>
                    <h3 className="font-display text-base sm:text-lg font-semibold text-white tracking-tight group-hover:text-[#3FA396] transition-colors">
                      Slot Locking
                    </h3>
                  </div>
                  <p className="text-xs text-white/70 leading-relaxed mt-1">
                    Instant confirmed token reservation. No prepayment required so nobody double-books your preferred time.
                  </p>
                </div>
              </div>

              {/* 3. Digital OPD queue pass */}
              <div className="rounded-2xl bg-white/[0.04] backdrop-blur-md border border-white/10 hover:border-[#3FA396]/60 hover:bg-white/[0.07] transition-all duration-300 overflow-hidden flex flex-col group hover:-translate-y-1 hover:shadow-xl">
                <div className="relative w-full aspect-[16/10] overflow-hidden bg-teal-950/40">
                  <img
                    src="/trust/queue-pass.jpg"
                    alt="Modern clinic waiting lounge with digital queue monitor"
                    width={640}
                    height={384}
                    loading="lazy"
                    className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0A2527]/90 via-[#0A2527]/20 to-transparent" />
                  {/* Floating Badges */}
                  <div className="absolute top-3 left-3 w-7 h-7 rounded-lg bg-black/50 backdrop-blur-md border border-white/20 flex items-center justify-center text-teal-300 shadow-xs">
                    <span className="material-symbols-outlined text-[15px]">qr_code_2</span>
                  </div>
                  <div className="absolute top-3 right-3 px-2 py-0.5 rounded-full bg-black/50 backdrop-blur-md border border-white/20 text-[9px] font-mono tracking-wider text-white/90 uppercase">
                    Live Token
                  </div>
                </div>
                <div className="p-4 sm:p-5 flex flex-col gap-2 flex-1 justify-between">
                  <div>
                    <span className="font-display text-2xl font-light text-[#3FA396] block mb-1">
                      03
                    </span>
                    <h3 className="font-display text-base sm:text-lg font-semibold text-white tracking-tight group-hover:text-[#3FA396] transition-colors">
                      Digital OPD Queue Pass
                    </h3>
                  </div>
                  <p className="text-xs text-white/70 leading-relaxed mt-1">
                    Receive a sequential daily token with estimated wait times directly on your mobile device.
                  </p>
                </div>
              </div>

              {/* 4. In-clinic care only */}
              <div className="rounded-2xl bg-white/[0.04] backdrop-blur-md border border-white/10 hover:border-[#3FA396]/60 hover:bg-white/[0.07] transition-all duration-300 overflow-hidden flex flex-col group hover:-translate-y-1 hover:shadow-xl">
                <div className="relative w-full aspect-[16/10] overflow-hidden bg-teal-950/40">
                  <img
                    src="/trust/in-clinic-care.jpg"
                    alt="Doctor consulting in-person with patient at consultation desk"
                    width={640}
                    height={384}
                    loading="lazy"
                    className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0A2527]/90 via-[#0A2527]/20 to-transparent" />
                  {/* Floating Badges */}
                  <div className="absolute top-3 left-3 w-7 h-7 rounded-lg bg-black/50 backdrop-blur-md border border-white/20 flex items-center justify-center text-teal-300 shadow-xs">
                    <span className="material-symbols-outlined text-[15px]">stethoscope</span>
                  </div>
                  <div className="absolute top-3 right-3 px-2 py-0.5 rounded-full bg-black/50 backdrop-blur-md border border-white/20 text-[9px] font-mono tracking-wider text-white/90 uppercase">
                    In-Person
                  </div>
                </div>
                <div className="p-4 sm:p-5 flex flex-col gap-2 flex-1 justify-between">
                  <div>
                    <span className="font-display text-2xl font-light text-[#3FA396] block mb-1">
                      04
                    </span>
                    <h3 className="font-display text-base sm:text-lg font-semibold text-white tracking-tight group-hover:text-[#3FA396] transition-colors">
                      In-Clinic Care Only
                    </h3>
                  </div>
                  <p className="text-xs text-white/70 leading-relaxed mt-1">
                    Dedicated in-person physical clinical examinations, vital health checks, and direct doctor continuity.
                  </p>
                </div>
              </div>
            </div>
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
                className="font-display text-3xl sm:text-4xl font-semibold text-[#0F292B] tracking-tight"
              >
                Doctors available this week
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
              className="font-display text-3xl sm:text-4xl font-semibold text-[#0F292B] tracking-tight mt-1.5"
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
                    width={480}
                    height={320}
                    decoding="async"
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
              className="font-display text-3xl sm:text-4xl font-semibold text-[#0F292B] tracking-tight mt-1.5"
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
                      width={64}
                      height={64}
                      decoding="async"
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
                      width={64}
                      height={64}
                      decoding="async"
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
                      width={64}
                      height={64}
                      decoding="async"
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
                      width={64}
                      height={64}
                      decoding="async"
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
                      width={64}
                      height={64}
                      decoding="async"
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
                      width={64}
                      height={64}
                      decoding="async"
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
                      width={64}
                      height={64}
                      decoding="async"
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
                      width={64}
                      height={64}
                      decoding="async"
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
                className="font-display text-3xl sm:text-4xl font-semibold text-[#0F292B] tracking-tight"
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
                Rigorous Clinical Verification
              </h3>
              <p className="text-xs sm:text-sm text-[#4A6062] leading-relaxed">
                Every doctor's clinical qualifications and professional credentials are independently audited before listing. We eliminate unqualified practice claims.
              </p>
            </div>

            {/* Feature 2 */}
            <div className="p-7 rounded-2xl bg-white border border-teal-100/90 shadow-sm hover:shadow-md transition-shadow flex flex-col gap-4">
              <div className="w-12 h-12 rounded-xl bg-teal-50 border border-teal-200/80 flex items-center justify-center text-[#3FA396] shadow-xs">
                <span className="material-symbols-outlined text-2xl">radar</span>
              </div>
              <h3 className="font-headline text-lg font-bold text-[#0F292B]">
                OPD Wait Time Guidance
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
