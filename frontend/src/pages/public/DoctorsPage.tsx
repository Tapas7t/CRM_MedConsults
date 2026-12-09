import { useState, useEffect, useTransition } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { useDocumentMeta } from '../../lib/seo';
import { Avatar } from '../../components/ui/Avatar';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Skeleton } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import { Pagination } from '../../components/ui/Pagination';
import type { DoctorPublic, ApiSuccessResponse } from '../../types';

const SPECIALTIES = [
  'All Specialties',
  'Cardiology',
  'Dermatology',
  'Orthopedics',
  'Pediatrics',
  'General Medicine',
  'Gynecology',
  'ENT',
  'Neurology',
] as const;

export function DoctorsPage() {
  useDocumentMeta(
    'Find Doctors',
    'Discover verified medical specialists and book confirmed in-clinic OPD consultations at MedConsults Bandra West, Mumbai.'
  );

  const [searchParams, setSearchParams] = useSearchParams();
  const [, startTransition] = useTransition();

  // URL state
  const specialtyParam = searchParams.get('specialty') || '';
  const qParam = searchParams.get('q') || '';
  const availableTodayParam = searchParams.get('availableToday') === 'true';
  const pageParam = parseInt(searchParams.get('page') || '1', 10);

  // Local state for 300ms debounced search input
  const [searchInput, setSearchInput] = useState(qParam);

  // Sync searchInput when URL changes externally
  const [prevQParam, setPrevQParam] = useState(qParam);
  if (qParam !== prevQParam) {
    setPrevQParam(qParam);
    setSearchInput(qParam);
  }

  // Debounce search input update to URL
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchInput !== qParam) {
        setSearchParams((prev) => {
          const next = new URLSearchParams(prev);
          if (searchInput.trim()) {
            next.set('q', searchInput.trim());
          } else {
            next.delete('q');
          }
          next.set('page', '1');
          return next;
        });
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [searchInput, qParam, setSearchParams]);

  // Handler for specialty chips
  const handleSpecialtySelect = (spec: string) => {
    startTransition(() => {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        if (spec === 'All Specialties' || !spec) {
          next.delete('specialty');
        } else {
          next.set('specialty', spec);
        }
        next.set('page', '1');
        return next;
      });
    });
  };

  // Handler for Available Today toggle
  const handleAvailableTodayToggle = (checked: boolean) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (checked) {
        next.set('availableToday', 'true');
      } else {
        next.delete('availableToday');
      }
      next.set('page', '1');
      return next;
    });
  };

  // Handler for clearing all filters
  const handleClearFilters = () => {
    setSearchInput('');
    setSearchParams(new URLSearchParams());
  };

  // Fetch doctors with TanStack Query
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['doctors', specialtyParam, qParam, availableTodayParam, pageParam],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (specialtyParam) params.set('specialty', specialtyParam);
      if (qParam) params.set('q', qParam);
      if (availableTodayParam) params.set('availableToday', 'true');
      params.set('page', String(pageParam));
      params.set('limit', '12');

      const res = await api.get<
        ApiSuccessResponse<{
          doctors: DoctorPublic[];
        }>
      >(`/doctors?${params.toString()}`);
      return res.data;
    },
    staleTime: 60 * 1000,
  });

  const doctors = data?.data?.doctors || [];
  const pagination = data?.pagination;
  const hasActiveFilters = Boolean(specialtyParam || qParam || availableTodayParam || pageParam > 1);

  return (
    <div className="w-full bg-surface-container-low min-h-[calc(100vh-80px)] py-8 sm:py-12 text-on-surface">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-8">
        {/* Header Strip */}
        <div className="flex flex-col gap-4">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-50 border border-teal-200/80 text-primary text-xs font-bold uppercase tracking-wider mb-2">
                <span className="material-symbols-outlined text-sm text-secondary">location_on</span>
                <span>Bandra West Clinic</span>
              </div>
              <h1 className="font-headline text-3xl sm:text-4xl font-bold text-on-surface tracking-tight">
                Specialist Clinician Directory
              </h1>
              <p className="text-xs sm:text-sm text-on-surface-variant mt-1.5 max-w-2xl leading-relaxed">
                Consult with verified clinicians across specialized clinical departments. Reserve guaranteed OPD time slots with zero advance payment.
              </p>
            </div>

            {/* Quick Summary Pill */}
            {data && (
              <div className="text-xs text-on-surface-variant bg-white px-3.5 py-2 rounded-xl border border-teal-100/80 shadow-xs shrink-0">
                <span className="font-bold text-on-surface">{pagination?.total || 0}</span> doctors found
              </div>
            )}
          </div>

          {/* Master Search & Filter Controls */}
          <Card variant="elevated" padding="md" className="flex flex-col gap-4 shadow-sm border-teal-100/90">
            {/* Search Input Row & Available Today */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <div className="relative flex-1">
                <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-teal-600/70 text-[20px] pointer-events-none">
                  search
                </span>
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search doctor by name, specialty, or condition..."
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-surface-container-low border border-teal-200/80 text-sm text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:ring-2 focus:ring-secondary focus:border-transparent transition-all"
                  aria-label="Search doctors"
                />
                {searchInput && (
                  <button
                    type="button"
                    onClick={() => setSearchInput('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface p-1"
                    aria-label="Clear search text"
                  >
                    <span className="material-symbols-outlined text-base">close</span>
                  </button>
                )}
              </div>

              {/* Available Today Toggle */}
              <label className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-surface-container-low border border-teal-200/80 hover:bg-teal-50/50 cursor-pointer select-none transition-colors shrink-0">
                <input
                  type="checkbox"
                  checked={availableTodayParam}
                  onChange={(e) => handleAvailableTodayToggle(e.target.checked)}
                  className="w-4 h-4 rounded text-secondary focus:ring-secondary cursor-pointer"
                />
                <span className="text-xs font-bold text-on-surface flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  Available Today
                </span>
              </label>

              {hasActiveFilters && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleClearFilters}
                  className="!text-xs text-secondary hover:text-primary shrink-0"
                >
                  <span className="material-symbols-outlined text-base">filter_alt_off</span>
                  <span>Clear filters</span>
                </Button>
              )}
            </div>

            {/* Specialty Chips Strip */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-0.5 no-scrollbar">
              {SPECIALTIES.map((spec) => {
                const isSelected =
                  (spec === 'All Specialties' && !specialtyParam) ||
                  spec.toLowerCase() === specialtyParam.toLowerCase();

                return (
                  <button
                    key={spec}
                    type="button"
                    onClick={() => handleSpecialtySelect(spec)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all shrink-0 cursor-pointer ${
                      isSelected
                        ? 'bg-primary text-white shadow-xs'
                        : 'bg-white border border-teal-200/70 text-on-surface-variant hover:border-secondary hover:text-on-surface'
                    }`}
                  >
                    {spec}
                  </button>
                );
              })}
            </div>
          </Card>
        </div>

        {/* Doctor Grid Viewport */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <Card key={i} variant="default" padding="md" className="flex flex-col gap-4">
                <div className="flex items-start gap-3.5">
                  <Skeleton variant="circular" width="56px" height="56px" />
                  <div className="flex-1 flex flex-col gap-2">
                    <Skeleton variant="text" width="70%" />
                    <Skeleton variant="text" width="40%" />
                  </div>
                </div>
                <Skeleton variant="rectangular" height="40px" className="rounded-xl" />
                <div className="flex items-center justify-between pt-2 border-t border-teal-50">
                  <Skeleton variant="text" width="30%" />
                  <Skeleton variant="rectangular" width="80px" height="32px" className="rounded-lg" />
                </div>
              </Card>
            ))}
          </div>
        ) : isError ? (
          <Card variant="elevated" padding="lg" className="text-center flex flex-col items-center gap-4 max-w-lg mx-auto">
            <div className="w-12 h-12 rounded-full bg-error-container/40 text-error flex items-center justify-center">
              <span className="material-symbols-outlined text-2xl">error</span>
            </div>
            <h3 className="font-headline text-lg font-bold text-on-surface">
              Unable to load clinicians
            </h3>
            <p className="text-xs text-on-surface-variant leading-relaxed">
              We encountered an issue retrieving the physician directory. Please try again.
            </p>
            <Button variant="secondary" size="sm" onClick={() => refetch()}>
              Try again
            </Button>
          </Card>
        ) : doctors.length === 0 ? (
          <Card variant="default" padding="lg" className="text-center py-12">
            <EmptyState
              icon="search_off"
              title="No doctors match your criteria"
              description="Try adjusting your search terms, removing specialty filters, or unticking the 'Available Today' toggle."
              action={
                hasActiveFilters ? (
                  <Button variant="secondary" size="sm" onClick={handleClearFilters}>
                    Clear all filters
                  </Button>
                ) : undefined
              }
            />
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {doctors.map((doctor) => (
              <Card
                key={doctor._id}
                variant="elevated"
                padding="md"
                className="flex flex-col justify-between hover:shadow-md hover:border-teal-200 transition-all border-teal-100/90"
              >
                <div className="flex flex-col gap-3">
                  {/* Top Doctor Avatar & Identity */}
                  <div className="flex items-start gap-3.5">
                    <div className="relative shrink-0">
                      <Avatar name={doctor.name} size="lg" />
                      {doctor.isOnline && (
                        <span
                          title="Online in clinic"
                          className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-emerald-500 border-2 border-white"
                        />
                      )}
                    </div>

                    <div className="flex flex-col min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <Link
                          data-testid="doctor-card-name"
                          to={`/doctors/${doctor._id}`}
                          className="font-headline text-base font-bold text-on-surface hover:text-secondary transition-colors truncate"
                        >
                          {doctor.name}
                        </Link>
                      </div>
                      <span className="text-xs font-semibold text-secondary mt-0.5">
                        {doctor.specialty}
                      </span>
                      <span className="text-[11px] text-on-surface-variant truncate mt-0.5">
                        {Array.isArray(doctor.qualifications)
                          ? doctor.qualifications.join(', ')
                          : doctor.qualifications || ''}
                      </span>
                    </div>
                  </div>

                  {/* Highlights Strip: Experience, Languages, Room */}
                  <div className="p-3 rounded-xl bg-surface-container-low border border-teal-100/60 flex flex-col gap-1.5 text-xs text-on-surface-variant">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[15px] text-secondary">
                          work_history
                        </span>
                        <span>{doctor.experienceYears ?? (doctor as DoctorPublic & { experience?: number }).experience ?? 0}+ years experience</span>
                      </span>
                      <span className="font-semibold text-primary bg-white px-2 py-0.5 rounded border border-teal-100/80 text-[11px]">
                        {doctor.clinicRoom || 'Room 101'}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 text-[11px] text-on-surface-variant">
                      <span className="material-symbols-outlined text-[15px] text-secondary">
                        translate
                      </span>
                      <span className="truncate">
                        Languages:{' '}
                        {Array.isArray(doctor.languages)
                          ? doctor.languages.join(', ')
                          : doctor.languages || ''}
                      </span>
                    </div>
                  </div>

                  {/* Bio teaser */}
                  {doctor.bio && (
                    <p className="text-xs text-on-surface-variant line-clamp-2 leading-relaxed">
                      {doctor.bio}
                    </p>
                  )}
                </div>

                {/* Footer Action Strip */}
                <div className="mt-4 pt-3 border-t border-teal-100/70 flex items-center justify-between gap-2">
                  <div className="flex flex-col">
                    <span className="text-xs text-on-surface-variant">Consultation fee</span>
                    <span className="font-headline text-sm font-bold text-primary">
                      ₹{doctor.consultationFee.toLocaleString('en-IN')}{' '}
                      <span className="text-[10px] font-normal text-on-surface-variant">
                        • Pay at clinic
                      </span>
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <Link to={`/doctors/${doctor._id}`}>
                      <Button variant="outline" size="sm" className="!px-3 !py-1 text-xs">
                        Profile
                      </Button>
                    </Link>
                    <Link to={`/doctors/${doctor._id}#booking`}>
                      <Button variant="primary" size="sm" className="!px-3.5 !py-1 text-xs">
                        Book
                      </Button>
                    </Link>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}

        {/* Pagination Controls */}
        {pagination && pagination.totalPages > 1 && (
          <div className="flex justify-center mt-4">
            <Pagination
              currentPage={pagination.page}
              totalPages={pagination.totalPages}
              onPageChange={(p) => {
                setSearchParams((prev) => {
                  const next = new URLSearchParams(prev);
                  next.set('page', String(p));
                  return next;
                });
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
