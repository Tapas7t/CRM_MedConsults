import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api, getApiError } from '../../lib/api';
import { useDocumentMeta } from '../../lib/seo';
import { formatKolkataDate } from '../../lib/date';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Avatar } from '../../components/ui/Avatar';
import { Skeleton } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { StatusChip } from '../../components/ui/StatusChip';
import { Icon } from '../../components/ui/Icon';
import {
  ADMIN_PENDING_DOCTORS_KEY,
  ApprovalChip,
  DoctorDecisionModal,
  doctorDisplayName,
  formatRupees,
  useDoctorDecision,
  type DoctorDecision,
} from './adminShared';
import type { AdminDoctorItem, AdminDoctorsResponse, ApiSuccessResponse } from '../../types';

export async function fetchPendingDoctors(): Promise<AdminDoctorItem[]> {
  const res = await api.get<ApiSuccessResponse<AdminDoctorsResponse>>('/doctors/admin/pending');
  return res.data.data.doctors || [];
}

function submittedAt(doc: AdminDoctorItem): string {
  const raw = doc.createdAt || doc.userId?.createdAt;
  return raw ? formatKolkataDate(raw) : '—';
}

function DetailItem({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex flex-col min-w-0">
      <dt className="text-on-surface-variant">{label}</dt>
      <dd className={`text-on-surface font-semibold break-words ${mono ? 'font-mono' : ''}`}>{value}</dd>
    </div>
  );
}

export function AdminApprovalsPage() {
  useDocumentMeta('Doctor approvals', 'Review pending doctor registrations and approve or block accounts.');
  const [decision, setDecision] = useState<DoctorDecision | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ADMIN_PENDING_DOCTORS_KEY,
    queryFn: fetchPendingDoctors,
  });
  const mutation = useDoctorDecision(() => setDecision(null));
  const doctors = data || [];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Doctor approvals"
        subtitle="Review new doctor registrations before they can sign in or appear in doctor search."
        badge={
          !isLoading && doctors.length > 0 ? (
            <StatusChip label={`${doctors.length} pending`} variant="warning" />
          ) : undefined
        }
      />

      {isLoading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6" data-testid="approvals-skeleton">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i} padding="lg" className="flex flex-col gap-4">
              <div className="flex items-center gap-3">
                <Skeleton className="w-12 h-12 rounded-full" />
                <div className="flex flex-col gap-2">
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="h-3 w-24" />
                </div>
              </div>
              <Skeleton className="h-20 w-full" />
            </Card>
          ))}
        </div>
      ) : isError ? (
        <ErrorState
          title="Could not load pending registrations"
          message={getApiError(error).message}
          onRetry={() => refetch()}
        />
      ) : doctors.length === 0 ? (
        <EmptyState
          icon="verified_user"
          title="No pending registrations"
          description="New doctor sign-ups will appear here for review."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {doctors.map((doc) => {
            const name = doctorDisplayName(doc);
            return (
              <Card key={doc._id} padding="md" className="flex flex-col gap-4" data-testid="pending-doctor-card">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={name} size="lg" />
                    <div className="flex flex-col min-w-0">
                      <h2 className="font-headline font-bold text-base text-primary truncate">{name}</h2>
                      <span className="text-xs font-semibold text-secondary truncate">{doc.specialty}</span>
                    </div>
                  </div>
                  <ApprovalChip status={doc.approvalStatus} />
                </div>

                <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-xs p-4 rounded-xl bg-surface-container-low border border-outline-variant">
                  <DetailItem label="Registration no." value={doc.registrationNo || '—'} mono />
                  <DetailItem label="Consultation fee" value={typeof doc.consultationFee === 'number' ? formatRupees(doc.consultationFee) : '—'} />
                  <div className="col-span-2">
                    <DetailItem
                      label="Qualifications"
                      value={doc.qualifications && doc.qualifications.length > 0 ? doc.qualifications.join(', ') : '—'}
                    />
                  </div>
                  <DetailItem label="Email" value={doc.userId?.email || '—'} />
                  <DetailItem label="Submitted" value={submittedAt(doc)} />
                </dl>

                <div className="flex items-center justify-end gap-3">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setDecision({ doctor: doc, action: 'block' })}
                    leftIcon={<Icon name="block" size="xs" />}
                    aria-label={`Block ${name}`}
                  >
                    Block
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => setDecision({ doctor: doc, action: 'approve' })}
                    leftIcon={<Icon name="check_circle" size="xs" />}
                    aria-label={`Approve ${name}`}
                  >
                    Approve
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <DoctorDecisionModal
        decision={decision}
        onClose={() => !mutation.isPending && setDecision(null)}
        onConfirm={(reason) => decision && mutation.mutate({ decision, reason })}
        isLoading={mutation.isPending}
      />
    </div>
  );
}
