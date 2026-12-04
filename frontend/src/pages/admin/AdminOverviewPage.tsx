import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api, getApiError } from '../../lib/api';
import { useDocumentMeta } from '../../lib/seo';
import { getKolkataOffsetDateString, getRelativeTime, getTodayKolkataString } from '../../lib/date';
import { formatAppointmentStatus } from '../../lib/labels';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Avatar } from '../../components/ui/Avatar';
import { Skeleton } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { StatusChip, getAppointmentStatusVariant } from '../../components/ui/StatusChip';
import { PresenceDot, isPresenceOnline } from '../../components/ui/PresenceDot';
import { Icon } from '../../components/ui/Icon';
import { fetchPendingDoctors } from './AdminApprovalsPage';
import {
  ADMIN_PENDING_DOCTORS_KEY,
  DoctorDecisionModal,
  doctorDisplayName,
  useDoctorDecision,
  type DoctorDecision,
} from './adminShared';
import type {
  AdminDoctorItem,
  AdminDoctorsResponse,
  ApiSuccessResponse,
  AppointmentsSummaryData,
  PaginationMeta,
} from '../../types';

const STATUS_ORDER = ['booked', 'checked_in', 'in_consultation', 'completed', 'cancelled', 'no_show'] as const;

async function fetchTotal(path: string): Promise<number> {
  const res = await api.get<ApiSuccessResponse<{ pagination?: PaginationMeta }>>(path);
  return res.data.data.pagination?.total ?? res.data.pagination?.total ?? 0;
}

function SectionCard({
  title,
  action,
  children,
}: {
  title: string;
  action?: { label: string; to: string };
  children: ReactNode;
}) {
  return (
    <Card padding="md" className="flex flex-col gap-4 min-w-0">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-headline font-bold text-base text-on-surface">{title}</h2>
        {action && (
          <Link
            to={action.to}
            className="inline-flex items-center gap-1 text-xs font-semibold text-secondary hover:text-primary rounded-md outline-none focus-visible:ring-2 focus-visible:ring-secondary"
          >
            {action.label}
            <Icon name="arrow_forward" size="xs" />
          </Link>
        )}
      </div>
      {children}
    </Card>
  );
}

function ListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="flex flex-col gap-3">
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="h-10 w-full" />
      ))}
    </div>
  );
}

export function AdminOverviewPage() {
  useDocumentMeta('Overview', 'Clinic-wide status for administrators.');
  const [decision, setDecision] = useState<DoctorDecision | null>(null);
  const mutation = useDoctorDecision(() => setDecision(null));

  const weekStartIso = `${getKolkataOffsetDateString(-6, getTodayKolkataString())}T00:00:00.000+05:30`;

  const patientsTotal = useQuery({
    queryKey: ['admin-overview', 'patients-total'],
    queryFn: () => fetchTotal('/patients?page=1&limit=1'),
  });
  const leadsThisWeek = useQuery({
    queryKey: ['admin-overview', 'leads-week', weekStartIso],
    queryFn: () => fetchTotal(`/leads?page=1&limit=1&from=${encodeURIComponent(weekStartIso)}`),
  });
  const summary = useQuery({
    queryKey: ['admin-overview', 'appointments-summary'],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<AppointmentsSummaryData>>('/appointments/summary');
      return res.data.data;
    },
    refetchInterval: 30000,
  });
  const doctors = useQuery({
    queryKey: ['admin-overview', 'doctors-presence'],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<AdminDoctorsResponse>>(
        '/doctors/admin/list?approvalStatus=approved&page=1&limit=100'
      );
      return res.data.data.doctors || [];
    },
    refetchInterval: 30000,
  });
  const pending = useQuery({ queryKey: ADMIN_PENDING_DOCTORS_KEY, queryFn: fetchPendingDoctors });

  const doctorList: AdminDoctorItem[] = [...(doctors.data || [])].sort((a, b) => {
    const ao = isPresenceOnline(a.isOnline, a.lastSeenAt) ? 0 : 1;
    const bo = isPresenceOnline(b.isOnline, b.lastSeenAt) ? 0 : 1;
    return ao - bo || doctorDisplayName(a).localeCompare(doctorDisplayName(b));
  });
  const onlineCount = doctorList.filter((d) => isPresenceOnline(d.isOnline, d.lastSeenAt)).length;
  const pendingList = pending.data || [];
  const counts = summary.data?.counts;

  const statValue = (q: { isLoading: boolean; isError: boolean }, value: ReactNode) =>
    q.isLoading ? <Skeleton className="h-7 w-12" /> : q.isError ? '—' : value;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Overview" subtitle="Clinic-wide numbers, doctor approvals, today's appointments and doctor presence." />

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
        <StatCard title="Patients" icon="group" value={statValue(patientsTotal, patientsTotal.data ?? 0)} />
        <StatCard
          title="Doctors online"
          icon="stethoscope"
          to="/admin/doctors"
          value={statValue(doctors, `${onlineCount} of ${doctorList.length}`)}
        />
        <StatCard
          title="Appointments today"
          icon="calendar_month"
          to="/admin/appointments?view=today"
          value={statValue(summary, counts?.total ?? 0)}
        />
        <StatCard
          title="Pending approvals"
          icon="verified_user"
          to="/admin/approvals"
          value={statValue(pending, pendingList.length)}
        />
        <StatCard title="New leads this week" icon="filter_alt" value={statValue(leadsThisWeek, leadsThisWeek.data ?? 0)} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <SectionCard title="Pending approvals" action={{ label: 'All approvals', to: '/admin/approvals' }}>
          {pending.isLoading ? (
            <ListSkeleton />
          ) : pending.isError ? (
            <ErrorState
              title="Could not load approvals"
              message={getApiError(pending.error).message}
              onRetry={() => pending.refetch()}
            />
          ) : pendingList.length === 0 ? (
            <EmptyState icon="verified_user" title="No pending registrations" description="New doctor sign-ups appear here." />
          ) : (
            <ul className="flex flex-col divide-y divide-outline-variant" aria-label="Pending doctor registrations">
              {pendingList.slice(0, 5).map((doc) => {
                const name = doctorDisplayName(doc);
                return (
                  <li key={doc._id} className="flex items-center justify-between gap-3 py-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar name={name} size="md" />
                      <div className="flex flex-col min-w-0">
                        <span className="text-sm font-semibold text-primary truncate">{name}</span>
                        <span className="text-xs text-on-surface-variant truncate">
                          {doc.specialty} · {doc.registrationNo || '—'}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setDecision({ doctor: doc, action: 'block' })}
                        aria-label={`Block ${name}`}
                      >
                        Block
                      </Button>
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => setDecision({ doctor: doc, action: 'approve' })}
                        aria-label={`Approve ${name}`}
                      >
                        Approve
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </SectionCard>

        <SectionCard title="Today's appointments" action={{ label: 'Open schedule', to: '/admin/appointments?view=today' }}>
          {summary.isLoading ? (
            <ListSkeleton rows={3} />
          ) : summary.isError ? (
            <ErrorState
              title="Could not load today's appointments"
              message={getApiError(summary.error).message}
              onRetry={() => summary.refetch()}
            />
          ) : !counts || counts.total === 0 ? (
            <EmptyState icon="calendar_month" title="No appointments today" description="Bookings for today will appear here." />
          ) : (
            <div className="flex flex-col gap-4" data-testid="appointments-by-status">
              <p className="text-sm text-on-surface-variant">
                <span className="font-headline font-bold text-2xl text-on-surface mr-2">{counts.total}</span>
                appointments scheduled today
              </p>
              <ul className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {STATUS_ORDER.map((status) => (
                  <li
                    key={status}
                    className="flex items-center justify-between gap-2 p-3 rounded-xl bg-surface-container-low border border-outline-variant"
                  >
                    <StatusChip label={formatAppointmentStatus(status)} variant={getAppointmentStatusVariant(status)} />
                    <span className="font-mono font-bold text-sm text-on-surface">{counts[status] ?? 0}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </SectionCard>
      </div>

      <SectionCard title="Doctor presence" action={{ label: 'All doctors', to: '/admin/doctors' }}>
        {doctors.isLoading ? (
          <ListSkeleton rows={5} />
        ) : doctors.isError ? (
          <ErrorState
            title="Could not load doctors"
            message={getApiError(doctors.error).message}
            onRetry={() => doctors.refetch()}
          />
        ) : doctorList.length === 0 ? (
          <EmptyState icon="stethoscope" title="No approved doctors" description="Approved doctors will appear here." />
        ) : (
          <ul className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3" aria-label="Doctor presence">
            {doctorList.map((doc) => {
              const name = doctorDisplayName(doc);
              const online = isPresenceOnline(doc.isOnline, doc.lastSeenAt);
              return (
                <li
                  key={doc._id}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl bg-surface-container-low border border-outline-variant"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={name} size="sm" />
                    <div className="flex flex-col min-w-0">
                      <span className="text-sm font-semibold text-primary truncate">{name}</span>
                      <span className="text-xs text-on-surface-variant truncate">
                        {doc.lastSeenAt ? `Last seen: ${getRelativeTime(doc.lastSeenAt)}` : 'Not seen yet'}
                      </span>
                    </div>
                  </div>
                  <PresenceDot online={online} showLabel />
                </li>
              );
            })}
          </ul>
        )}
      </SectionCard>

      <DoctorDecisionModal
        decision={decision}
        onClose={() => !mutation.isPending && setDecision(null)}
        onConfirm={(reason) => decision && mutation.mutate({ decision, reason })}
        isLoading={mutation.isPending}
      />
    </div>
  );
}
