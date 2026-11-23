import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api, getApiError } from '../../lib/api';
import { useDocumentMeta } from '../../lib/seo';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Card } from '../../components/ui/Card';
import { Avatar } from '../../components/ui/Avatar';
import { Skeleton } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import { StatusChip } from '../../components/ui/StatusChip';
import { Icon } from '../../components/ui/Icon';
import { WalkInModal } from './WalkInModal';
import type { DoctorDirectoryItem, DoctorsDirectoryResponse, ApiSuccessResponse } from '../../types';

export function StaffDoctorsPage() {
  useDocumentMeta(
    'Clinicians Directory',
    'Onboarded medical specialists, live clinical status, room allocations, and direct contact details.'
  );

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'online' | 'on_duty' | 'offline'>('all');
  const [specialtyFilter, setSpecialtyFilter] = useState('');
  const [walkInOpen, setWalkInOpen] = useState(false);

  // Visibility-aware fast polling for instant status synchronization
  const [isTabVisible, setIsTabVisible] = useState(
    typeof document !== 'undefined' ? !document.hidden : true
  );

  useEffect(() => {
    const handleVisibility = () => {
      setIsTabVisible(typeof document !== 'undefined' ? !document.hidden : true);
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  // Poll every 3 seconds while tab is active to instantly catch doctor online/offline toggles
  const refetchInterval = isTabVisible ? 3000 : false;

  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: ['doctors-directory', statusFilter, specialtyFilter, search],
    queryFn: async () => {
      const params: Record<string, string> = {};
      if (statusFilter !== 'all') params.status = statusFilter;
      if (specialtyFilter) params.specialty = specialtyFilter;
      if (search.trim()) params.q = search.trim();

      const queryStr = new URLSearchParams(params).toString();
      const res = await api.get<ApiSuccessResponse<DoctorsDirectoryResponse>>(
        `/doctors/directory${queryStr ? `?${queryStr}` : ''}`
      );
      return res.data.data;
    },
    refetchInterval,
    refetchOnWindowFocus: true,
  });

  const doctors: DoctorDirectoryItem[] = data?.doctors || [];
  const stats = data?.stats || {
    total: 0,
    onlineCount: 0,
    onDutyCount: 0,
    offDutyCount: 0,
  };

  // Extract unique specialties for filter dropdown
  const uniqueSpecialties = Array.from(
    new Set(doctors.map((d) => d.specialty).filter(Boolean))
  ).sort();

  const handleOpenWalkIn = () => {
    setWalkInOpen(true);
  };

  return (
    <div className="flex flex-col gap-6 p-6 max-w-7xl mx-auto w-full">
      {/* Page Header */}
      <PageHeader
        title="Doctors"
        subtitle="Onboarded specialists, live clinical status, room allocations, and direct contact details."
        actions={
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              disabled={isFetching}
              title="Refresh live clinicians status"
              className="flex items-center gap-2"
            >
              <Icon
                name="sync"
                size="sm"
                className={isFetching ? 'animate-spin text-[#3FA396]' : 'text-[#3FA396]'}
              />
              <span>{isFetching ? 'Syncing...' : 'Sync Live'}</span>
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => handleOpenWalkIn()}
              className="flex items-center gap-2"
            >
              <Icon name="person_add" size="sm" />
              <span>Register Walk-in</span>
            </Button>
          </div>
        }
      />

      {/* Metric Cards Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Specialists"
          value={isLoading ? <Skeleton className="h-7 w-12" /> : stats.total}
          icon="stethoscope"
        />
        <StatCard
          title="Online Now"
          value={
            isLoading ? (
              <Skeleton className="h-7 w-12" />
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-emerald-700 font-bold">{stats.onlineCount}</span>
                <span className="inline-flex w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
              </div>
            )
          }
          icon="sensors"
        />
        <StatCard
          title="On Duty Today"
          value={isLoading ? <Skeleton className="h-7 w-12" /> : stats.onDutyCount}
          icon="calendar_today"
        />
        <StatCard
          title="Off Duty"
          value={isLoading ? <Skeleton className="h-7 w-12" /> : stats.offDutyCount}
          icon="schedule"
        />
      </div>

      {/* Filter and Search Controls */}
      <Card padding="md" className="flex flex-col gap-4">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          {/* Status Filter Tabs */}
          <div className="flex items-center gap-1.5 p-1 bg-teal-50/70 border border-teal-100 rounded-xl overflow-x-auto [scrollbar-width:none]">
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                statusFilter === 'all'
                  ? 'bg-white text-[#0D3B3E] shadow-xs border border-teal-200/60 font-bold'
                  : 'text-[#4A6062] hover:text-[#0D3B3E]'
              }`}
            >
              All Specialists ({stats.total})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('online')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                statusFilter === 'online'
                  ? 'bg-emerald-50 text-emerald-900 shadow-xs border border-emerald-300 font-bold'
                  : 'text-[#4A6062] hover:text-emerald-800'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>Online Now ({stats.onlineCount})</span>
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('on_duty')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                statusFilter === 'on_duty'
                  ? 'bg-white text-[#0D3B3E] shadow-xs border border-teal-200/60 font-bold'
                  : 'text-[#4A6062] hover:text-[#0D3B3E]'
              }`}
            >
              On Duty Today ({stats.onDutyCount})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('offline')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                statusFilter === 'offline'
                  ? 'bg-white text-[#0D3B3E] shadow-xs border border-teal-200/60 font-bold'
                  : 'text-[#4A6062] hover:text-[#0D3B3E]'
              }`}
            >
              Offline
            </button>
          </div>

          {/* Search & Specialty Filter */}
          <div className="flex items-center gap-3 min-w-0 md:w-auto">
            <div className="w-48">
              <Select
                value={specialtyFilter}
                onChange={(e) => setSpecialtyFilter(e.target.value)}
                aria-label="Filter by specialty"
              >
                <option value="">All Specialties</option>
                {uniqueSpecialties.map((spec) => (
                  <option key={spec} value={spec}>
                    {spec}
                  </option>
                ))}
              </Select>
            </div>
            <div className="w-64">
              <Input
                type="search"
                placeholder="Search clinician, room..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                leftIcon={<Icon name="search" size="sm" />}
                aria-label="Search clinician"
              />
            </div>
          </div>
        </div>
      </Card>

      {/* Directory Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {Array.from({ length: 6 }).map((_, idx) => (
            <Card key={idx} padding="lg" className="flex flex-col gap-4">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <Skeleton className="w-12 h-12 rounded-full" />
                  <div className="flex flex-col gap-1.5">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-3 w-24" />
                  </div>
                </div>
                <Skeleton className="h-5 w-16 rounded-full" />
              </div>
              <div className="flex flex-col gap-2 pt-2 border-t border-teal-100">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-3/4" />
              </div>
            </Card>
          ))}
        </div>
      ) : isError ? (
        <Card padding="lg" className="text-center py-12 flex flex-col items-center justify-center gap-3">
          <Icon name="error" size="lg" className="text-red-500" />
          <h3 className="font-headline font-bold text-lg text-[#0F292B]">Failed to load clinicians</h3>
          <p className="text-xs text-[#4A6062] max-w-md">
            {getApiError(error).message || 'An unexpected error occurred while fetching the doctor roster.'}
          </p>
          <Button variant="outline" size="sm" onClick={() => refetch()} className="mt-2">
            Try Again
          </Button>
        </Card>
      ) : doctors.length === 0 ? (
        <EmptyState
          icon="stethoscope"
          title="No clinicians found"
          description={
            search || statusFilter !== 'all' || specialtyFilter
              ? 'No medical specialists match your active search or filter criteria.'
              : 'No doctors are currently onboarded in the clinic system.'
          }
          action={
            (search || statusFilter !== 'all' || specialtyFilter) ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearch('');
                  setStatusFilter('all');
                  setSpecialtyFilter('');
                }}
              >
                Clear Filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {doctors.map((doc) => {
            return (
              <Card
                key={doc._id}
                padding="lg"
                className="flex flex-col justify-between gap-5 transition-all duration-200 hover:shadow-md hover:border-teal-300 relative group"
              >
                {/* Card Header: Avatar, Name, Specialty, Online Status */}
                <div className="flex flex-col gap-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative shrink-0">
                        <Avatar name={doc.name} size="lg" />
                        <span
                          className={`absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full border-2 border-white ${
                            doc.isOnline
                              ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.7)]'
                              : 'bg-slate-300'
                          }`}
                          title={doc.isOnline ? 'Online Now' : 'Offline'}
                          aria-label={doc.isOnline ? 'Online Now' : 'Offline'}
                        />
                      </div>
                      <div className="flex flex-col min-w-0">
                        <h3 className="font-headline font-bold text-base text-[#0D3B3E] truncate">
                          {doc.name}
                        </h3>
                        <span className="text-xs font-semibold text-[#3FA396] truncate">
                          {doc.specialty}
                        </span>
                      </div>
                    </div>

                    {/* Online / Offline Status Badge */}
                    <StatusChip
                      label={doc.isOnline ? 'Online' : 'Offline'}
                      variant={doc.isOnline ? 'success' : 'neutral'}
                      pulse={doc.isOnline}
                    />
                  </div>

                  {/* Qualifications & Registration */}
                  <div className="flex items-center gap-2 text-[11px] text-[#4A6062] flex-wrap">
                    {doc.qualifications && doc.qualifications.length > 0 && (
                      <span className="font-medium bg-teal-50 px-2 py-0.5 rounded-md border border-teal-100/70">
                        {doc.qualifications.join(', ')}
                      </span>
                    )}
                    {doc.registrationNo && (
                      <span className="font-mono text-[10px] text-[#5A7577]">
                        Reg: {doc.registrationNo}
                      </span>
                    )}
                  </div>
                </div>

                {/* Direct Contact Details Block */}
                <div className="flex flex-col gap-2 p-3 rounded-xl bg-teal-50/50 border border-teal-100/60">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 text-[#4A6062] font-medium">
                      <Icon name="call" size="sm" className="text-[#3FA396]" />
                      <span>Phone</span>
                    </span>
                    {doc.phone ? (
                      <a
                        href={`tel:${doc.phone}`}
                        className="font-mono font-bold text-[#0D3B3E] hover:text-[#3FA396] hover:underline transition-colors"
                        title={`Call ${doc.name}`}
                      >
                        {doc.phone}
                      </a>
                    ) : (
                      <span className="text-[#5A7577] italic">Not provided</span>
                    )}
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 text-[#4A6062] font-medium">
                      <Icon name="mail" size="sm" className="text-[#3FA396]" />
                      <span>Email</span>
                    </span>
                    {doc.email ? (
                      <a
                        href={`mailto:${doc.email}`}
                        className="font-mono font-medium text-[#0D3B3E] hover:text-[#3FA396] hover:underline transition-colors truncate max-w-[160px]"
                        title={`Email ${doc.name}`}
                      >
                        {doc.email}
                      </a>
                    ) : (
                      <span className="text-[#5A7577] italic">Not provided</span>
                    )}
                  </div>
                </div>

                {/* Clinic Assignment & Today's Shift Block */}
                <div className="flex flex-col gap-2 text-xs border-t border-teal-100/70 pt-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[#4A6062]">Clinic Room</span>
                    <span className="font-semibold text-[#0F292B] bg-white px-2 py-0.5 rounded-md border border-teal-100">
                      {doc.clinicRoom || 'Room 101'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-[#4A6062]">Standard Fee</span>
                    <span className="font-bold text-[#0D3B3E]">₹{doc.consultationFee}</span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-[#4A6062]">Today's Shift</span>
                    <span
                      className={`text-[11px] font-medium px-2 py-0.5 rounded-md border ${
                        doc.onDutyToday
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-slate-50 text-[#5A7577] border-slate-200'
                      }`}
                    >
                      {doc.onDutyToday ? 'On Duty' : 'Off Duty'}
                    </span>
                  </div>

                  {doc.onDutyToday && (
                    <div className="text-[11px] text-[#4A6062] bg-white/70 p-2 rounded-lg border border-teal-100/60 font-mono">
                      {doc.shiftHours}
                    </div>
                  )}
                </div>

                {/* Action Buttons */}
                <div className="flex items-center gap-2 pt-2 border-t border-teal-100/70">
                  <Link
                    to={`/staff/appointments?doctorId=${doc._id}`}
                    className="flex-1"
                  >
                    <Button variant="outline" size="sm" className="w-full flex items-center justify-center gap-1.5 text-xs">
                      <Icon name="calendar_month" size="sm" />
                      <span>Appointments</span>
                    </Button>
                  </Link>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => handleOpenWalkIn()}
                    className="flex-1 flex items-center justify-center gap-1.5 text-xs"
                  >
                    <Icon name="add" size="sm" />
                    <span>Book Walk-in</span>
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Walk-in Registration Modal */}
      {walkInOpen && (
        <WalkInModal
          isOpen={walkInOpen}
          onClose={() => setWalkInOpen(false)}
          onSuccess={() => {
            setWalkInOpen(false);
            refetch();
          }}
        />
      )}
    </div>
  );
}
