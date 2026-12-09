import { useState } from 'react';
import { useParams, useNavigate, useLocation, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, getApiError } from '../../lib/api';
import { useAuth } from '../../auth/AuthContext';
import { useDocumentMeta } from '../../lib/seo';
import {
  getTodayKolkataString,
  formatKolkataDate,
  formatKolkataTime,
  getKolkataHour,
} from '../../lib/date';
import { Avatar } from '../../components/ui/Avatar';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Skeleton } from '../../components/ui/Skeleton';
import type {
  DoctorPublic,
  DoctorSlotsResponse,
  Slot,
  ApiSuccessResponse,
  Appointment,
} from '../../types';

export function DoctorProfilePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { user } = useAuth();

  // Selected date & slot state
  const todayKolkata = getTodayKolkataString();
  const initialNavState = location.state as { date?: string; slot?: Slot; reason?: string } | undefined;
  const [selectedDate, setSelectedDate] = useState<string>(initialNavState?.date || todayKolkata);
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(initialNavState?.slot || null);
  const [reason, setReason] = useState<string>(initialNavState?.reason || '');
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [resendSuccess, setResendSuccess] = useState(false);

  // Restore date/slot if redirected back from login
  const [prevLocState, setPrevLocState] = useState(location.state);
  if (location.state !== prevLocState) {
    setPrevLocState(location.state);
    const state = location.state as { date?: string; slot?: Slot; reason?: string } | undefined;
    if (state?.date) setSelectedDate(state.date);
    if (state?.slot) setSelectedSlot(state.slot);
    if (state?.reason) setReason(state.reason);
  }

  // Query doctor public details
  const {
    data: doctor,
    isLoading: isDoctorLoading,
    isError: isDoctorError,
  } = useQuery({
    queryKey: ['doctor', id],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<{ doctor: DoctorPublic } | DoctorPublic>>(`/doctors/${id}`);
      const payload = res.data.data;
      return 'doctor' in payload ? payload.doctor : payload;
    },
    enabled: Boolean(id),
    retry: 1,
  });

  useDocumentMeta(
    doctor ? `${doctor.name} - ${doctor.specialty}` : 'Doctor Profile',
    doctor?.bio || 'Book in-clinic specialist consultation at MedConsults Clinic, Bandra West, Mumbai.'
  );

  // Generate next 14 days for date strip
  const dateStripList: Array<{ dateStr: string; label: string; subLabel: string; isToday: boolean }> = [];
  const baseDate = new Date();
  for (let i = 0; i < 14; i++) {
    const d = new Date(baseDate);
    d.setDate(baseDate.getDate() + i);
    const dateStr = getTodayKolkataString(d);
    const isToday = i === 0;
    const isTomorrow = i === 1;
    const label = isToday ? 'Today' : isTomorrow ? 'Tomorrow' : formatKolkataDate(d, { weekday: 'short' });
    const subLabel = formatKolkataDate(d, { day: 'numeric', month: 'short' });
    dateStripList.push({ dateStr, label, subLabel, isToday });
  }

  // Calculate max booking date (30 days ahead)
  const maxDateObj = new Date(baseDate);
  maxDateObj.setDate(baseDate.getDate() + 30);
  const maxDateStr = getTodayKolkataString(maxDateObj);

  // Query slots for selectedDate
  const {
    data: slotsData,
    isLoading: isSlotsLoading,
    isError: isSlotsError,
    error: slotsQueryError,
    refetch: refetchSlots,
  } = useQuery({
    queryKey: ['doctor-slots', id, selectedDate],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<DoctorSlotsResponse>>(
        `/doctors/${id}/slots?date=${selectedDate}`
      );
      return res.data.data;
    },
    enabled: Boolean(id && selectedDate),
    retry: false,
  });

  // Booking mutation
  const bookingMutation = useMutation({
    mutationFn: async () => {
      if (!id || !selectedSlot) throw new Error('No slot selected');
      const res = await api.post<
        ApiSuccessResponse<{
          appointment: Appointment;
          tokenNumber: number;
          appointmentCode: string;
        }>
      >('/appointments', {
        doctorId: id,
        start: selectedSlot.start,
        reason: reason.trim() || undefined,
      });
      return res.data.data;
    },
    onSuccess: (data) => {
      // Invalidate appointment cache & slots cache
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      queryClient.invalidateQueries({ queryKey: ['doctor-slots', id] });
      // Navigate to confirmed page
      navigate(`/appointments/${data.appointment._id}/confirmed`);
    },
    onError: (err: unknown) => {
      const apiErr = getApiError(err);
      if (apiErr.code === 'CONFLICT' || apiErr.code === 'SLOT_TAKEN') {
        setBookingError(
          apiErr.message ||
            'This appointment slot was just booked by another patient. Please select another slot.'
        );
        // Reload slots immediately to reflect taken slot, but keep reason intact
        setSelectedSlot(null);
        refetchSlots();
      } else if (apiErr.code === 'EMAIL_NOT_VERIFIED') {
        setBookingError(
          'Your email address must be verified before booking appointments. Please click resend below.'
        );
      } else if (apiErr.code === 'RATE_LIMIT_EXCEEDED') {
        setBookingError('Too many requests. Please wait a moment before trying again.');
      } else {
        setBookingError(apiErr.message || 'Failed to complete appointment booking. Please try again.');
      }
    },
  });

  // Resend verification mutation
  const resendMutation = useMutation({
    mutationFn: async () => {
      if (!user?.email) throw new Error('No user email');
      await api.post('/auth/resend-verification', { email: user.email });
    },
    onSuccess: () => {
      setResendSuccess(true);
      setTimeout(() => setResendSuccess(false), 8000);
    },
    onError: (err) => {
      const apiErr = getApiError(err);
      setBookingError(apiErr.message || 'Failed to resend verification link.');
    },
  });

  // Handle slot booking confirmation click
  const handleConfirmBooking = () => {
    setBookingError(null);

    // 1. Check if signed in
    if (!user) {
      navigate('/sign-in', {
        state: {
          from: location,
          doctorId: id,
          date: selectedDate,
          slot: selectedSlot,
          reason,
        },
      });
      return;
    }

    // 2. Check if user role is patient
    if (user.role !== 'patient') {
      setBookingError(
        'Only patients can book online appointments. Clinic staff and doctors must use their staff portal.'
      );
      return;
    }

    // 3. Check if email is verified
    if (!user.emailVerified) {
      setBookingError(
        'Your email address must be verified before booking appointments. Please click resend below.'
      );
      return;
    }

    // 4. Trigger booking mutation
    bookingMutation.mutate();
  };

  // 404 for unknown or unapproved doctor
  if (isDoctorError || (!isDoctorLoading && !doctor)) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center">
        <Card variant="elevated" padding="lg" className="flex flex-col items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-teal-50 text-secondary flex items-center justify-center">
            <span className="material-symbols-outlined text-3xl">person_off</span>
          </div>
          <h1 className="font-headline text-2xl sm:text-3xl font-bold text-on-surface">
            Doctor Not Found
          </h1>
          <p className="text-xs sm:text-sm text-on-surface-variant max-w-md leading-relaxed">
            The clinician profile you requested does not exist, is not approved, or is no longer practicing at this facility.
          </p>
          <Link to="/doctors" className="mt-2">
            <Button variant="primary" size="md">
              View Available Doctors
            </Button>
          </Link>
        </Card>
      </div>
    );
  }

  // Loading skeleton
  if (isDoctorLoading || !doctor) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col gap-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 flex flex-col gap-6">
            <Card variant="elevated" padding="lg">
              <div className="flex items-start gap-4">
                <Skeleton variant="circular" width="80px" height="80px" />
                <div className="flex-1 flex flex-col gap-2">
                  <Skeleton variant="text" width="60%" />
                  <Skeleton variant="text" width="40%" />
                  <Skeleton variant="text" width="80%" />
                </div>
              </div>
            </Card>
          </div>
          <div className="lg:col-span-5">
            <Card variant="elevated" padding="lg">
              <Skeleton variant="rectangular" height="300px" className="rounded-xl" />
            </Card>
          </div>
        </div>
      </div>
    );
  }

  // Group slots into Morning (< 12:00), Afternoon (12:00 - 16:00), Evening (>= 16:00)
  const allSlots = slotsData?.slots || [];
  const morningSlots = allSlots.filter((s) => getKolkataHour(s.start) < 12);
  const afternoonSlots = allSlots.filter((s) => {
    const h = getKolkataHour(s.start);
    return h >= 12 && h < 16;
  });
  const eveningSlots = allSlots.filter((s) => getKolkataHour(s.start) >= 16);

  // Check 400 error message on slots
  const slotsErrorObj = slotsQueryError ? getApiError(slotsQueryError) : null;

  return (
    <div className="w-full bg-surface-container-low min-h-[calc(100vh-80px)] py-8 sm:py-12 text-on-surface">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-8">
        {/* Breadcrumb Navigation */}
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs font-semibold text-on-surface-variant">
          <Link to="/" className="hover:text-primary transition-colors">
            Home
          </Link>
          <span className="material-symbols-outlined text-[14px]">chevron_right</span>
          <Link to="/doctors" className="hover:text-primary transition-colors">
            Doctors
          </Link>
          <span className="material-symbols-outlined text-[14px]">chevron_right</span>
          <span className="text-primary">{doctor.name}</span>
        </nav>

        {/* Main Two-Column Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Doctor Dossier (7 Cols) */}
          <div className="lg:col-span-7 flex flex-col gap-6">
            {/* Header Hero Card */}
            <Card variant="elevated" padding="lg" className="flex flex-col gap-5 border-teal-100/90 shadow-sm relative overflow-hidden">
              <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-primary via-secondary to-inverse-primary" />

              <div className="flex flex-col sm:flex-row items-start gap-5 pt-1">
                <div className="relative shrink-0">
                  <Avatar name={doctor.name} size="xl" />
                  {doctor.isOnline && (
                    <span
                      title="Doctor active in clinic"
                      className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-emerald-500 border-2 border-white shadow-xs"
                    />
                  )}
                </div>

                <div className="flex flex-col flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1
                      data-testid="doctor-profile-name"
                      className="font-headline text-2xl sm:text-3xl font-bold text-on-surface tracking-tight"
                    >
                      {doctor.name}
                    </h1>
                    {doctor.isOnline && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                        In Clinic
                      </span>
                    )}
                  </div>

                  <span className="text-sm font-semibold text-secondary mt-1">
                    {doctor.specialty}
                  </span>

                  <span className="text-xs text-on-surface-variant mt-1">
                    {Array.isArray(doctor.qualifications)
                      ? doctor.qualifications.join(', ')
                      : doctor.qualifications || ''}
                  </span>

                  {/* Highlights Strip */}
                  <div className="flex flex-wrap items-center gap-2.5 mt-3 pt-3 border-t border-teal-100/60">
                    <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-teal-50/60 text-primary text-xs font-semibold">
                      <span className="material-symbols-outlined text-[16px] text-secondary">
                        work_history
                      </span>
                      <span>{doctor.experienceYears ?? (doctor as DoctorPublic & { experience?: number }).experience ?? 0}+ Years Clinical Exp.</span>
                    </div>

                    <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-teal-50/60 text-primary text-xs font-semibold">
                      <span className="material-symbols-outlined text-[16px] text-secondary">
                        meeting_room
                      </span>
                      <span>{doctor.clinicRoom || 'Room 101'}</span>
                    </div>

                    <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-teal-50/60 text-primary text-xs font-semibold">
                      <span className="material-symbols-outlined text-[16px] text-secondary">
                        translate
                      </span>
                      <span>
                        {Array.isArray(doctor.languages)
                          ? doctor.languages.join(', ')
                          : doctor.languages || ''}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </Card>

            {/* About / Clinical Biography */}
            <Card variant="default" padding="lg" className="flex flex-col gap-3">
              <h2 className="font-headline text-lg font-bold text-on-surface">
                About &amp; Clinical Background
              </h2>
              <p className="text-xs sm:text-sm text-on-surface-variant leading-relaxed">
                {doctor.bio ||
                  `${doctor.name} is a senior consultant in ${doctor.specialty} dedicated to comprehensive clinical evaluations and individualized treatment protocols at MedConsults Clinic, Bandra West, Mumbai.`}
              </p>
            </Card>

            {/* In-Clinic Facility Information */}
            <Card variant="default" padding="lg" className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h2 className="font-headline text-lg font-bold text-on-surface">
                  Consultation Location &amp; Policy
                </h2>
                <Badge variant="teal" size="sm">
                  In-Clinic Care Only
                </Badge>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-1 text-xs text-on-surface-variant">
                <div className="flex items-start gap-2.5 p-3 rounded-xl bg-teal-50/40 border border-teal-100/60">
                  <span className="material-symbols-outlined text-lg text-secondary shrink-0 mt-0.5">
                    apartment
                  </span>
                  <div>
                    <span className="font-bold text-on-surface block">MedConsults Clinic</span>
                    <span>14 Turner Road, Bandra West, Mumbai 400050</span>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 p-3 rounded-xl bg-teal-50/40 border border-teal-100/60">
                  <span className="material-symbols-outlined text-lg text-secondary shrink-0 mt-0.5">
                    price_check
                  </span>
                  <div>
                    <span className="font-bold text-on-surface block">Pay at Clinic</span>
                    <span>Zero online prepayment. Settle directly at the reception counter.</span>
                  </div>
                </div>
              </div>
            </Card>
          </div>

          {/* Right Column: Sticky Booking Engine (5 Cols) */}
          <aside id="booking" className="lg:col-span-5 w-full lg:sticky lg:top-24 flex flex-col gap-4">
            <Card variant="elevated" padding="lg" className="flex flex-col gap-5 border-teal-100/90 shadow-md">
              {/* Fee Ribbon */}
              <div className="flex items-center justify-between pb-3 border-b border-teal-100">
                <div>
                  <h3 className="font-headline text-base font-bold text-on-surface">
                    Book In-Clinic Slot
                  </h3>
                  <span className="text-xs text-secondary font-semibold">
                    Sequential OPD Queue Token
                  </span>
                </div>
                <div className="text-right">
                  <span className="font-headline text-2xl font-bold text-primary">
                    ₹{(doctor.consultationFee ?? 0).toLocaleString('en-IN')}
                  </span>
                  <span className="text-[10px] text-on-surface-variant block">Pay at clinic</span>
                </div>
              </div>

              {/* Role warning banner */}
              {user && user.role !== 'patient' && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
                  Only patients can book online consultations. Clinic staff must register appointments via the Staff Portal.
                </div>
              )}

              {/* Unverified email warning banner */}
              {user && user.role === 'patient' && !user.emailVerified && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex flex-col gap-2">
                  <div className="flex items-start gap-2">
                    <span className="material-symbols-outlined text-base text-amber-700 shrink-0 mt-0.5">
                      mark_email_unread
                    </span>
                    <div>
                      <span className="font-bold block">Please verify your email address</span>
                      <span>
                        A verification link was sent to your email. You must verify before booking appointments.
                      </span>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => resendMutation.mutate()}
                    disabled={resendMutation.isPending}
                    className="!text-xs self-start"
                  >
                    {resendMutation.isPending ? 'Sending...' : 'Resend verification email'}
                  </Button>
                </div>
              )}

              {resendSuccess && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
                  <span className="material-symbols-outlined text-base text-emerald-600">check_circle</span>
                  <span>Verification link resent! Please check your inbox.</span>
                </div>
              )}

              {/* Date Selection Strip */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <label htmlFor="calendar-date-input" className="text-xs font-bold text-on-surface">
                    Select Date
                  </label>
                  {/* Native date picker for picking up to 30 days ahead */}
                  <div className="flex items-center gap-1.5 text-xs text-secondary">
                    <span className="material-symbols-outlined text-[16px]">calendar_month</span>
                    <input
                      id="calendar-date-input"
                      type="date"
                      min={todayKolkata}
                      max={maxDateStr}
                      value={selectedDate}
                      onChange={(e) => {
                        setSelectedDate(e.target.value);
                        setSelectedSlot(null);
                        setBookingError(null);
                      }}
                      className="bg-transparent text-xs font-bold text-primary cursor-pointer outline-none border-b border-teal-300 pb-0.5"
                    />
                  </div>
                </div>

                {/* 14-Day Scrollable Chips */}
                <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-0.5 no-scrollbar">
                  {dateStripList.map((item) => {
                    const isSelected = item.dateStr === selectedDate;
                    return (
                      <button
                        key={item.dateStr}
                        type="button"
                        onClick={() => {
                          setSelectedDate(item.dateStr);
                          setSelectedSlot(null);
                          setBookingError(null);
                        }}
                        className={`shrink-0 px-3 py-2 rounded-xl text-center flex flex-col items-center transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-primary text-white shadow-sm ring-2 ring-primary ring-offset-1'
                            : 'bg-surface-container-low hover:bg-teal-50 border border-teal-200/70 text-on-surface'
                        }`}
                      >
                        <span className={`text-[10px] font-semibold ${isSelected ? 'text-teal-200' : 'text-on-surface-variant'}`}>
                          {item.label}
                        </span>
                        <span className="text-xs font-bold mt-0.5">{item.subLabel}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Slot Selector Groups */}
              <div className="flex flex-col gap-3 min-h-[140px]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-on-surface">
                    Available Consultation Slots
                  </span>
                  <span className="text-[11px] text-on-surface-variant">
                    {formatKolkataDate(selectedDate, { weekday: 'short', month: 'short', day: 'numeric' })}
                  </span>
                </div>

                {isSlotsLoading ? (
                  <div className="grid grid-cols-3 gap-2 py-4">
                    {[1, 2, 3, 4, 5, 6].map((i) => (
                      <Skeleton key={i} variant="rectangular" height="36px" className="rounded-xl" />
                    ))}
                  </div>
                ) : isSlotsError ? (
                  <div className="p-4 rounded-xl bg-error-container/20 border border-error/30 text-center text-xs text-error">
                    {slotsErrorObj?.message || 'Unable to load slots for this date. Dates beyond 30 days are disallowed.'}
                  </div>
                ) : allSlots.length === 0 ? (
                  <div className="p-6 rounded-xl bg-teal-50/40 border border-teal-100 text-center flex flex-col items-center gap-1.5">
                    <span className="material-symbols-outlined text-2xl text-on-surface-variant">event_busy</span>
                    <span className="text-xs font-bold text-on-surface">No slots available for this day</span>
                    <span className="text-[11px] text-on-surface-variant">
                      Dr. {doctor.name} does not hold OPD sessions on this date or all slots are booked.
                    </span>
                  </div>
                ) : (
                  <div className="flex flex-col gap-3.5">
                    {/* Morning */}
                    {morningSlots.length > 0 && (
                      <div className="flex flex-col gap-1.5">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant flex items-center gap-1">
                          <span className="material-symbols-outlined text-[14px] text-amber-500">wb_sunny</span>
                          Morning Slots
                        </span>
                        <div className="grid grid-cols-3 gap-2">
                          {morningSlots.map((slot) => {
                            const isChosen = selectedSlot?.start === slot.start;
                            return (
                              <button
                                key={slot.start}
                                type="button"
                                onClick={() => {
                                  setSelectedSlot(slot);
                                  setBookingError(null);
                                }}
                                className={`py-2 px-1 rounded-xl text-xs font-bold text-center transition-all cursor-pointer ${
                                  isChosen
                                    ? 'bg-secondary text-white shadow-xs'
                                    : 'bg-surface-container-low hover:bg-teal-50 border border-teal-200/80 text-on-surface'
                                }`}
                              >
                                {formatKolkataTime(slot.start)}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Afternoon */}
                    {afternoonSlots.length > 0 && (
                      <div className="flex flex-col gap-1.5">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant flex items-center gap-1">
                          <span className="material-symbols-outlined text-[14px] text-orange-400">light_mode</span>
                          Afternoon Slots
                        </span>
                        <div className="grid grid-cols-3 gap-2">
                          {afternoonSlots.map((slot) => {
                            const isChosen = selectedSlot?.start === slot.start;
                            return (
                              <button
                                key={slot.start}
                                type="button"
                                onClick={() => {
                                  setSelectedSlot(slot);
                                  setBookingError(null);
                                }}
                                className={`py-2 px-1 rounded-xl text-xs font-bold text-center transition-all cursor-pointer ${
                                  isChosen
                                    ? 'bg-secondary text-white shadow-xs'
                                    : 'bg-surface-container-low hover:bg-teal-50 border border-teal-200/80 text-on-surface'
                                }`}
                              >
                                {formatKolkataTime(slot.start)}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Evening */}
                    {eveningSlots.length > 0 && (
                      <div className="flex flex-col gap-1.5">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant flex items-center gap-1">
                          <span className="material-symbols-outlined text-[14px] text-indigo-400">nights_stay</span>
                          Evening Slots
                        </span>
                        <div className="grid grid-cols-3 gap-2">
                          {eveningSlots.map((slot) => {
                            const isChosen = selectedSlot?.start === slot.start;
                            return (
                              <button
                                key={slot.start}
                                type="button"
                                onClick={() => {
                                  setSelectedSlot(slot);
                                  setBookingError(null);
                                }}
                                className={`py-2 px-1 rounded-xl text-xs font-bold text-center transition-all cursor-pointer ${
                                  isChosen
                                    ? 'bg-secondary text-white shadow-xs'
                                    : 'bg-surface-container-low hover:bg-teal-50 border border-teal-200/80 text-on-surface'
                                }`}
                              >
                                {formatKolkataTime(slot.start)}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Booking Error Banner */}
              {bookingError && (
                <div className="p-3 rounded-xl bg-error-container/30 border border-error/30 text-xs text-error flex items-start gap-2">
                  <span className="material-symbols-outlined text-base shrink-0">error</span>
                  <span>{bookingError}</span>
                </div>
              )}

              {/* Slot Confirmation Details & Reason Field */}
              {(selectedSlot || reason || bookingError) && (
                <div className="flex flex-col gap-3 pt-3 border-t border-teal-100 animate-in fade-in duration-200">
                  {selectedSlot && (
                    <div className="p-3 rounded-xl bg-teal-50/60 border border-teal-200/70 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span className="material-symbols-outlined text-secondary text-lg">event_available</span>
                        <div>
                          <span className="font-bold text-primary block">
                            {formatKolkataDate(selectedSlot.start, { weekday: 'short', month: 'short', day: 'numeric' })}
                          </span>
                          <span className="text-on-surface-variant">{formatKolkataTime(selectedSlot.start)} Slot</span>
                        </div>
                      </div>
                      <Badge variant="teal" size="sm">
                        Pay at Clinic
                      </Badge>
                    </div>
                  )}

                  {/* Reason for visit input (max 120 chars) */}
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between text-xs">
                      <label htmlFor="visit-reason" className="font-bold text-on-surface">
                        Reason for consultation (optional)
                      </label>
                      <span className="text-[11px] text-on-surface-variant">
                        {reason.length}/120
                      </span>
                    </div>
                    <input
                      id="visit-reason"
                      type="text"
                      maxLength={120}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="e.g. Routine consultation, annual health check..."
                      className="w-full px-3 py-2 rounded-xl bg-surface-container-low border border-teal-200/80 text-xs text-on-surface placeholder:text-on-surface-variant/50 focus:outline-none focus:ring-2 focus:ring-secondary"
                    />
                  </div>

                  {/* Confirm Booking Action Button */}
                  <Button
                    variant="primary"
                    size="lg"
                    onClick={handleConfirmBooking}
                    disabled={
                      !selectedSlot ||
                      bookingMutation.isPending ||
                      (Boolean(user) && user?.role !== 'patient') ||
                      (Boolean(user) && user?.role === 'patient' && !user?.emailVerified)
                    }
                    className="w-full mt-1 font-bold"
                  >
                    {bookingMutation.isPending ? (
                      'Securing your token...'
                    ) : !user ? (
                      'Sign In to Confirm Booking'
                    ) : (
                      'Confirm booking'
                    )}
                  </Button>
                </div>
              )}
            </Card>
          </aside>
        </div>
      </div>
    </div>
  );
}
