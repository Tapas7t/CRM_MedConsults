import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api, getApiError } from '../../lib/api';
import { useRealtimeStatus } from '../../lib/useRealtime';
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
  const [viewMode, setViewMode] = useState<'board' | 'list'>('board');
  const [walkInOpen, setWalkInOpen] = useState(false);
  const { isConnected: isRealtimeConnected } = useRealtimeStatus();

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

  // Poll every 3 seconds while tab is active and realtime socket is disconnected
  const refetchInterval = !isRealtimeConnected && isTabVisible ? 3000 : false;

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
                className={isFetching ? 'animate-spin text-secondary' : 'text-secondary'}
              />
              <span>{isFetching ? 'Syncing...' : 'Sync Live'}</span>
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setWalkInOpen(true)}
              className="flex items-center gap-2"
            >
              <Icon name="person_add" size="sm" />
              <span>Register Walk-in</span>
            </Button>
          </div>
        }
      />

      {/* Interactive Metric Cards Row (Clickable Filters) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Specialists"
          value={isLoading ? <Skeleton className="h-7 w-12" /> : stats.total}
          icon="stethoscope"
          onClick={() => setStatusFilter('all')}
          isActive={statusFilter === 'all'}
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
          onClick={() => setStatusFilter('online')}
          isActive={statusFilter === 'online'}
        />
        <StatCard
          title="On Duty Today"
          value={isLoading ? <Skeleton className="h-7 w-12" /> : stats.onDutyCount}
          icon="calendar_today"
          onClick={() => setStatusFilter('on_duty')}
          isActive={statusFilter === 'on_duty'}
        />
        <StatCard
          title="Off Duty"
          value={isLoading ? <Skeleton className="h-7 w-12" /> : stats.offDutyCount}
          icon="schedule"
          onClick={() => setStatusFilter('offline')}
          isActive={statusFilter === 'offline'}
        />
      </div>

      {/* Filter, Search & View Switcher Controls Bar */}
      <Card padding="md" className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        {/* Left Side: Specialty Filter & Search Input */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1 min-w-0">
          <div className="w-full sm:w-52">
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
          <div className="w-full sm:w-72">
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

        {/* Right Side: View Mode Switcher (Board vs List) */}
        <div className="flex items-center justify-end">
          <div
            role="group"
            aria-label="View mode switcher"
            className="flex items-center p-1 bg-teal-50/70 border border-teal-100/80 rounded-xl"
          >
            <button
              type="button"
              onClick={() => setViewMode('board')}
              aria-pressed={viewMode === 'board'}
              title="Board view"
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                viewMode === 'board'
                  ? 'bg-white text-primary shadow-xs border border-teal-200/60 font-bold'
                  : 'text-on-surface-variant hover:text-primary'
              }`}
            >
              <Icon name="grid_view" size="sm" />
              <span>Board</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-pressed={viewMode === 'list'}
              title="List view"
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-white text-primary shadow-xs border border-teal-200/60 font-bold'
                  : 'text-on-surface-variant hover:text-primary'
              }`}
            >
              <Icon name="view_list" size="sm" />
              <span>List</span>
            </button>
          </div>
        </div>
      </Card>

      {/* Directory Content: Loading, Error, Empty, or Data */}
      {isLoading ? (
        viewMode === 'board' ? (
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
        ) : (
          <Card padding="none" className="overflow-hidden">
            <div className="p-4 space-y-3">
              {Array.from({ length: 5 }).map((_, idx) => (
                <Skeleton key={idx} className="h-12 w-full" />
              ))}
            </div>
          </Card>
        )
      ) : isError ? (
        <Card padding="lg" className="text-center py-12 flex flex-col items-center justify-center gap-3">
          <Icon name="error" size="lg" className="text-red-500" />
          <h3 className="font-headline font-bold text-lg text-on-surface">Failed to load clinicians</h3>
          <p className="text-xs text-on-surface-variant max-w-md">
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
      ) : viewMode === 'board' ? (
        /* Board / Card Grid View (Clean, compact, no bottom buttons) */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {doctors.map((doc) => (
            <Card
              key={doc._id}
              padding="lg"
              className="flex flex-col justify-between gap-4 transition-all duration-200 hover:shadow-md hover:border-teal-300 relative group"
            >
              {/* Card Header: Avatar, Name, Specialty, Online Status */}
              <div className="flex flex-col gap-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative shrink-0">
                      <Avatar name={doc.name} size="lg" />
                      <span
                        className={`absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full border-2 border-white ${
                          doc.isOnline
                            ? 'bg-emerald-500 shadow-clinical-glow'
                            : 'bg-slate-300'
                        }`}
                        title={doc.isOnline ? 'Online Now' : 'Offline'}
                        aria-label={doc.isOnline ? 'Online Now' : 'Offline'}
                      />
                    </div>
                    <div className="flex flex-col min-w-0">
                      <h3 className="font-headline font-bold text-base text-primary truncate">
                        {doc.name}
                      </h3>
                      <span className="text-xs font-semibold text-secondary truncate">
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
                <div className="flex items-center gap-2 text-[11px] text-on-surface-variant flex-wrap">
                  {doc.qualifications && doc.qualifications.length > 0 && (
                    <span className="font-medium bg-teal-50 px-2 py-0.5 rounded-md border border-teal-100/70">
                      {doc.qualifications.join(', ')}
                    </span>
                  )}
                  {doc.registrationNo && (
                    <span className="font-mono text-[10px] text-on-surface-variant">
                      Reg: {doc.registrationNo}
                    </span>
                  )}
                </div>
              </div>

              {/* Direct Contact Details Block */}
              <div className="flex flex-col gap-2 p-3 rounded-xl bg-teal-50/50 border border-teal-100/60">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-2 text-on-surface-variant font-medium">
                    <Icon name="call" size="sm" className="text-secondary" />
                    <span>Phone</span>
                  </span>
                  {doc.phone ? (
                    <a
                      href={`tel:${doc.phone}`}
                      className="font-mono font-bold text-primary hover:text-secondary hover:underline transition-colors"
                      title={`Call ${doc.name}`}
                    >
                      {doc.phone}
                    </a>
                  ) : (
                    <span className="text-on-surface-variant italic">Not provided</span>
                  )}
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-2 text-on-surface-variant font-medium">
                    <Icon name="mail" size="sm" className="text-secondary" />
                    <span>Email</span>
                  </span>
                  {doc.email ? (
                    <a
                      href={`mailto:${doc.email}`}
                      className="font-mono font-medium text-primary hover:text-secondary hover:underline transition-colors truncate max-w-[160px]"
                      title={`Email ${doc.name}`}
                    >
                      {doc.email}
                    </a>
                  ) : (
                    <span className="text-on-surface-variant italic">Not provided</span>
                  )}
                </div>
              </div>

              {/* Clinic Assignment & Today's Shift Block */}
              <div className="flex flex-col gap-2 text-xs border-t border-teal-100/70 pt-3">
                <div className="flex items-center justify-between">
                  <span className="text-on-surface-variant">Clinic Room</span>
                  <span className="font-semibold text-on-surface bg-white px-2 py-0.5 rounded-md border border-teal-100">
                    {doc.clinicRoom || 'Room 101'}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-on-surface-variant">Standard Fee</span>
                  <span className="font-bold text-primary">₹{doc.consultationFee}</span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-on-surface-variant">Today's Shift</span>
                  <span
                    className={`text-[11px] font-medium px-2 py-0.5 rounded-md border ${
                      doc.onDutyToday
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : 'bg-slate-50 text-on-surface-variant border-slate-200'
                    }`}
                  >
                    {doc.onDutyToday ? 'On Duty' : 'Off Duty'}
                  </span>
                </div>

                {doc.onDutyToday && (
                  <div className="text-[11px] text-on-surface-variant bg-white/70 p-2 rounded-lg border border-teal-100/60 font-mono">
                    {doc.shiftHours}
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      ) : (
        /* List / Table View */
        <Card padding="none" className="overflow-hidden border border-teal-100/80 shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-teal-100/80 bg-teal-50/50 text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider">
                  <th scope="col" className="py-3.5 px-4">Clinician</th>
                  <th scope="col" className="py-3.5 px-4">Specialty</th>
                  <th scope="col" className="py-3.5 px-4">Status</th>
                  <th scope="col" className="py-3.5 px-4">Phone</th>
                  <th scope="col" className="py-3.5 px-4">Email</th>
                  <th scope="col" className="py-3.5 px-4">Room</th>
                  <th scope="col" className="py-3.5 px-4">Standard Fee</th>
                  <th scope="col" className="py-3.5 px-4">Today's Shift</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-teal-50 text-xs">
                {doctors.map((doc) => (
                  <tr
                    key={doc._id}
                    className="hover:bg-teal-50/40 transition-colors group"
                  >
                    {/* Clinician: Avatar + Name + Reg No */}
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <div className="relative shrink-0">
                          <Avatar name={doc.name} size="md" />
                          <span
                            className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-white ${
                              doc.isOnline ? 'bg-emerald-500' : 'bg-slate-300'
                            }`}
                            aria-hidden="true"
                          />
                        </div>
                        <div className="flex flex-col min-w-0">
                          <span className="font-bold text-primary font-headline text-sm truncate">
                            {doc.name}
                          </span>
                          <span className="text-[11px] text-on-surface-variant truncate font-mono">
                            {doc.registrationNo ? `Reg: ${doc.registrationNo}` : doc.qualifications?.join(', ')}
                          </span>
                        </div>
                      </div>
                    </td>

                    {/* Specialty */}
                    <td className="py-3.5 px-4 font-semibold text-secondary">
                      {doc.specialty}
                    </td>

                    {/* Status */}
                    <td className="py-3.5 px-4">
                      <StatusChip
                        label={doc.isOnline ? 'Online' : 'Offline'}
                        variant={doc.isOnline ? 'success' : 'neutral'}
                        pulse={doc.isOnline}
                      />
                    </td>

                    {/* Phone */}
                    <td className="py-3.5 px-4">
                      {doc.phone ? (
                        <a
                          href={`tel:${doc.phone}`}
                          className="font-mono font-medium text-primary hover:text-secondary hover:underline transition-colors flex items-center gap-1.5"
                        >
                          <Icon name="call" size="sm" className="text-secondary" />
                          <span>{doc.phone}</span>
                        </a>
                      ) : (
                        <span className="text-on-surface-variant italic text-[11px]">N/A</span>
                      )}
                    </td>

                    {/* Email */}
                    <td className="py-3.5 px-4">
                      {doc.email ? (
                        <a
                          href={`mailto:${doc.email}`}
                          className="font-mono text-primary hover:text-secondary hover:underline transition-colors flex items-center gap-1.5 truncate max-w-[180px]"
                        >
                          <Icon name="mail" size="sm" className="text-secondary" />
                          <span className="truncate">{doc.email}</span>
                        </a>
                      ) : (
                        <span className="text-on-surface-variant italic text-[11px]">N/A</span>
                      )}
                    </td>

                    {/* Room */}
                    <td className="py-3.5 px-4">
                      <span className="px-2 py-0.5 rounded-md bg-teal-50 text-on-surface border border-teal-100 font-semibold text-[11px]">
                        {doc.clinicRoom || 'Room 101'}
                      </span>
                    </td>

                    {/* Standard Fee */}
                    <td className="py-3.5 px-4 font-bold text-primary">
                      ₹{doc.consultationFee}
                    </td>

                    {/* Today's Shift */}
                    <td className="py-3.5 px-4">
                      <div className="flex flex-col gap-0.5">
                        <span
                          className={`text-[10px] font-medium px-2 py-0.5 rounded-md border w-fit ${
                            doc.onDutyToday
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : 'bg-slate-50 text-on-surface-variant border-slate-200'
                          }`}
                        >
                          {doc.onDutyToday ? 'On Duty' : 'Off Duty'}
                        </span>
                        {doc.onDutyToday && (
                          <span className="text-[10px] font-mono text-on-surface-variant">
                            {doc.shiftHours}
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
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
