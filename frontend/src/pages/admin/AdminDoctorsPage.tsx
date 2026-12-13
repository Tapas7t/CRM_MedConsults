import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api, getApiError } from '../../lib/api';
import { useDocumentMeta } from '../../lib/seo';
import { getRelativeTime } from '../../lib/date';
import { formatDoctorApproval } from '../../lib/labels';
import { PageHeader } from '../../components/ui/PageHeader';
import { FilterBar } from '../../components/ui/FilterBar';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Avatar } from '../../components/ui/Avatar';
import { Skeleton } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { Pagination } from '../../components/ui/Pagination';
import { Tabs } from '../../components/ui/Tabs';
import { Drawer } from '../../components/ui/Drawer';
import { RowActions, type RowActionItem } from '../../components/ui/RowActions';
import { StatusChip } from '../../components/ui/StatusChip';
import { PresenceDot, isPresenceOnline } from '../../components/ui/PresenceDot';
import { Icon } from '../../components/ui/Icon';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../../components/ui/Table';
import {
  ApprovalChip,
  DoctorDecisionModal,
  doctorDisplayName,
  formatRupees,
  useDebouncedValue,
  useDoctorDecision,
  type DoctorDecision,
  type DoctorDecisionAction,
} from './adminShared';
import type { AdminDoctorItem, AdminDoctorsResponse, ApiSuccessResponse } from '../../types';

type ApprovalFilter = 'all' | 'approved' | 'pending' | 'blocked';
type OnlineFilter = 'all' | 'true' | 'false';

const APPROVAL_TABS: Array<{ id: ApprovalFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'approved', label: formatDoctorApproval('approved') },
  { id: 'pending', label: formatDoctorApproval('pending') },
  { id: 'blocked', label: formatDoctorApproval('blocked') },
];

export const ADMIN_SPECIALTIES = [
  'Cardiology',
  'Dermatology',
  'Orthopedics',
  'Pediatrics',
  'General Medicine',
  'Gynecology',
  'ENT',
  'Neurology',
];

const PAGE_SIZE = 20;

function lastSeenText(doc: AdminDoctorItem): string {
  return doc.lastSeenAt ? `Last seen: ${getRelativeTime(doc.lastSeenAt)}` : 'Not seen yet';
}

/** Actions allowed for each approval state: approve pending, block active, unblock blocked. */
export function doctorActionsFor(status: string): DoctorDecisionAction[] {
  if (status === 'pending') return ['approve', 'block'];
  if (status === 'blocked') return ['unblock'];
  return ['block'];
}

const ACTION_LABELS: Record<DoctorDecisionAction, string> = {
  approve: 'Approve',
  block: 'Block',
  unblock: 'Unblock',
};

function DrawerRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">{label}</span>
      <div className="text-sm text-on-surface break-words">{children}</div>
    </div>
  );
}

export function AdminDoctorsPage() {
  useDocumentMeta('Doctors', 'Every doctor account with approval state, presence and consultation details.');

  const [approval, setApproval] = useState<ApprovalFilter>('all');
  const [online, setOnline] = useState<OnlineFilter>('all');
  const [specialty, setSpecialty] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<AdminDoctorItem | null>(null);
  const [decision, setDecision] = useState<DoctorDecision | null>(null);
  const debouncedSearch = useDebouncedValue(search.trim(), 300);

  const filterKey = `${approval}|${online}|${specialty}|${debouncedSearch}`;
  const [prevFilterKey, setPrevFilterKey] = useState(filterKey);
  if (filterKey !== prevFilterKey) {
    setPrevFilterKey(filterKey);
    setPage(1);
  }

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-doctors', approval, online, specialty, debouncedSearch, page],
    queryFn: async () => {
      const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) });
      if (approval !== 'all') params.set('approvalStatus', approval);
      if (online !== 'all') params.set('online', online);
      if (specialty) params.set('specialty', specialty);
      if (debouncedSearch) params.set('q', debouncedSearch);
      const res = await api.get<ApiSuccessResponse<AdminDoctorsResponse>>(`/doctors/admin/list?${params}`);
      return res.data.data;
    },
  });

  const mutation = useDoctorDecision(() => {
    setDecision(null);
    setSelected(null);
  });

  const doctors = data?.doctors || [];
  const totalPages = data?.pagination?.totalPages || 1;
  const hasFilters = approval !== 'all' || online !== 'all' || Boolean(specialty) || Boolean(debouncedSearch);

  const clearFilters = () => {
    setApproval('all');
    setOnline('all');
    setSpecialty('');
    setSearch('');
  };

  const rowActions = (doc: AdminDoctorItem): { primary: RowActionItem; secondary: RowActionItem[] } => {
    const [first, ...rest] = doctorActionsFor(doc.approvalStatus);
    const toItem = (action: DoctorDecisionAction): RowActionItem => ({
      label: ACTION_LABELS[action],
      icon: action === 'block' ? 'block' : 'check_circle',
      destructive: action === 'block',
      onClick: () => setDecision({ doctor: doc, action }),
    });
    return {
      primary: { label: 'View', icon: 'visibility', onClick: () => setSelected(doc) },
      secondary: [first, ...rest].map(toItem),
    };
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Doctors"
        subtitle="Every doctor account with approval state, presence and consultation details."
        badge={data?.pagination ? <StatusChip label={`${data.pagination.total} total`} variant="teal" /> : undefined}
      />

      <FilterBar className="!flex-col !items-stretch">
        <div className="flex flex-col gap-4 w-full">
          <Tabs
            tabs={APPROVAL_TABS}
            activeTab={approval}
            onChange={(id) => setApproval(id as ApprovalFilter)}
            variant="pill"
          />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              type="search"
              placeholder="Search name, email, room, registration..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              leftIcon={<Icon name="search" size="sm" />}
              aria-label="Search doctors"
            />
            <Select value={specialty} onChange={(e) => setSpecialty(e.target.value)} aria-label="Filter by specialty">
              <option value="">All specialties</option>
              {ADMIN_SPECIALTIES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </Select>
            <Select
              value={online}
              onChange={(e) => setOnline(e.target.value as OnlineFilter)}
              aria-label="Filter by presence"
            >
              <option value="all">Any presence</option>
              <option value="true">Online</option>
              <option value="false">Offline</option>
            </Select>
          </div>
        </div>
      </FilterBar>

      {isLoading ? (
        <Card padding="md" className="flex flex-col gap-3" data-testid="doctors-skeleton">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </Card>
      ) : isError ? (
        <ErrorState title="Could not load doctors" message={getApiError(error).message} onRetry={() => refetch()} />
      ) : doctors.length === 0 ? (
        <EmptyState
          icon="stethoscope"
          title="No doctors found"
          description={hasFilters ? 'No doctors match the current filters.' : 'No doctor accounts exist yet.'}
          action={
            hasFilters ? (
              <Button variant="outline" size="sm" onClick={clearFilters}>
                Clear filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="flex flex-col gap-4">
          <Table>
            <TableHeader>
              <tr>
                <TableHead>Doctor</TableHead>
                <TableHead>Specialty</TableHead>
                <TableHead>Approval</TableHead>
                <TableHead>Presence</TableHead>
                <TableHead>Room</TableHead>
                <TableHead>Fee</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </tr>
            </TableHeader>
            <TableBody>
              {doctors.map((doc) => {
                const name = doctorDisplayName(doc);
                const isOnlineNow = isPresenceOnline(doc.isOnline, doc.lastSeenAt);
                const actions = rowActions(doc);
                return (
                  <TableRow key={doc._id}>
                    <TableCell>
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar name={name} size="md" />
                        <div className="flex flex-col min-w-0">
                          <span className="font-semibold text-primary truncate">{name}</span>
                          <span className="text-xs text-on-surface-variant truncate">{doc.userId?.email || '—'}</span>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-secondary font-semibold">{doc.specialty}</TableCell>
                    <TableCell>
                      <ApprovalChip status={doc.approvalStatus} />
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-0.5">
                        <PresenceDot online={isOnlineNow} showLabel />
                        <span className="text-xs text-on-surface-variant">{lastSeenText(doc)}</span>
                      </div>
                    </TableCell>
                    <TableCell>{doc.clinicRoom || '—'}</TableCell>
                    <TableCell className="font-semibold">
                      {typeof doc.consultationFee === 'number' ? formatRupees(doc.consultationFee) : '—'}
                    </TableCell>
                    <TableCell className="text-right">
                      <RowActions
                        primaryAction={actions.primary}
                        secondaryActions={actions.secondary}
                        moreAriaLabel={`More actions for ${name}`}
                      />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          {totalPages > 1 && <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />}
        </div>
      )}

      <Drawer
        isOpen={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? doctorDisplayName(selected) : undefined}
        description={selected?.specialty}
        size="md"
        footer={
          selected ? (
            <>
              {doctorActionsFor(selected.approvalStatus).map((action) => (
                <Button
                  key={action}
                  size="sm"
                  variant={action === 'block' ? 'danger' : 'primary'}
                  onClick={() => setDecision({ doctor: selected, action })}
                >
                  {ACTION_LABELS[action]}
                </Button>
              ))}
            </>
          ) : undefined
        }
      >
        {selected && (
          <div className="flex flex-col gap-5" data-testid="doctor-drawer">
            <div className="flex items-center gap-3">
              <ApprovalChip status={selected.approvalStatus} />
              <PresenceDot online={isPresenceOnline(selected.isOnline, selected.lastSeenAt)} showLabel />
              <span className="text-xs text-on-surface-variant">{lastSeenText(selected)}</span>
            </div>
            <DrawerRow label="Email">{selected.userId?.email || '—'}</DrawerRow>
            <DrawerRow label="Phone">{selected.userId?.phone || '—'}</DrawerRow>
            <DrawerRow label="Registration no.">
              <span className="font-mono">{selected.registrationNo || '—'}</span>
            </DrawerRow>
            <DrawerRow label="Qualifications">
              {selected.qualifications && selected.qualifications.length > 0 ? selected.qualifications.join(', ') : '—'}
            </DrawerRow>
            <DrawerRow label="Experience">
              {typeof selected.experienceYears === 'number' ? `${selected.experienceYears} years` : '—'}
            </DrawerRow>
            <DrawerRow label="Languages">
              {selected.languages && selected.languages.length > 0 ? selected.languages.join(', ') : '—'}
            </DrawerRow>
            <DrawerRow label="Clinic room">{selected.clinicRoom || '—'}</DrawerRow>
            <DrawerRow label="Consultation fee">
              {typeof selected.consultationFee === 'number' ? formatRupees(selected.consultationFee) : '—'}
            </DrawerRow>
            <DrawerRow label="Schedule">
              <div className="flex flex-col gap-2">
                <Link
                  to={`/admin/appointments?doctorId=${selected._id}&view=today`}
                  className="inline-flex items-center gap-1.5 text-secondary font-semibold hover:text-primary focus-visible:ring-2 focus-visible:ring-secondary rounded-md outline-none"
                >
                  <Icon name="calendar_month" size="sm" />
                  Today's appointments
                </Link>
                <Link
                  to={`/admin/appointments?doctorId=${selected._id}&view=week`}
                  className="inline-flex items-center gap-1.5 text-secondary font-semibold hover:text-primary focus-visible:ring-2 focus-visible:ring-secondary rounded-md outline-none"
                >
                  <Icon name="date_range" size="sm" />
                  This week's appointments
                </Link>
              </div>
            </DrawerRow>
          </div>
        )}
      </Drawer>

      <DoctorDecisionModal
        decision={decision}
        onClose={() => !mutation.isPending && setDecision(null)}
        onConfirm={(reason) => decision && mutation.mutate({ decision, reason })}
        isLoading={mutation.isPending}
      />
    </div>
  );
}
