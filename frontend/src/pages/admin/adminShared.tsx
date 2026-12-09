import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, getApiError } from '../../lib/api';
import { formatDoctorApproval, formatUserStatus } from '../../lib/labels';
import { StatusChip, type StatusChipVariant } from '../../components/ui/StatusChip';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import { FormField } from '../../components/ui/FormField';
import { Textarea } from '../../components/ui/Textarea';
import { useToast } from '../../components/ui/Toast';
import type { AdminDoctorItem } from '../../types';

const APPROVAL_VARIANTS: Record<string, StatusChipVariant> = {
  approved: 'success',
  pending: 'warning',
  blocked: 'error',
  rejected: 'error',
};

const USER_STATUS_VARIANTS: Record<string, StatusChipVariant> = {
  active: 'success',
  pending: 'warning',
  blocked: 'error',
};

export function ApprovalChip({ status }: { status: string }) {
  return <StatusChip label={formatDoctorApproval(status)} variant={APPROVAL_VARIANTS[status] || 'neutral'} />;
}

export function UserStatusChip({ status }: { status: string }) {
  return <StatusChip label={formatUserStatus(status)} variant={USER_STATUS_VARIANTS[status] || 'neutral'} />;
}

export function formatRupees(amount: number | undefined | null): string {
  return `₹${new Intl.NumberFormat('en-IN').format(amount ?? 0)}`;
}

export function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(t);
  }, [value, delayMs]);
  return debounced;
}

/** Display name for an admin doctor row; never a fallback word. */
export function doctorDisplayName(doc: AdminDoctorItem): string {
  return doc.userId?.name || '—';
}

// ---------------------------------------------------------------------------
// Doctor approve / block / unblock decision (shared by Overview, Approvals, Doctors)
// ---------------------------------------------------------------------------

export type DoctorDecisionAction = 'approve' | 'block' | 'unblock';

export interface DoctorDecision {
  doctor: AdminDoctorItem;
  action: DoctorDecisionAction;
}

export const REASON_MAX_LENGTH = 500;
export const ADMIN_PENDING_DOCTORS_KEY = ['admin-pending-doctors'];

/** Unblock is served by the approve endpoint; the API records it as a distinct audit action. */
function decisionEndpoint(action: DoctorDecisionAction): 'approve' | 'block' {
  return action === 'block' ? 'block' : 'approve';
}

export function useDoctorDecision(onDone?: () => void) {
  const queryClient = useQueryClient();
  const toast = useToast();

  return useMutation({
    mutationFn: async ({ decision, reason }: { decision: DoctorDecision; reason: string }) => {
      const trimmed = reason.trim();
      await api.post(
        `/doctors/${decision.doctor._id}/${decisionEndpoint(decision.action)}`,
        trimmed ? { reason: trimmed } : {}
      );
      return decision;
    },
    onSuccess: ({ doctor, action }) => {
      const name = doctorDisplayName(doctor);
      if (action === 'approve') toast.success('Doctor approved', `${name} can now sign in and appears in doctor search.`);
      if (action === 'unblock') toast.success('Doctor unblocked', `${name} has access again and appears in doctor search.`);
      if (action === 'block') toast.success('Doctor blocked', `${name} has been signed out of every session.`);
      queryClient.invalidateQueries({ queryKey: ADMIN_PENDING_DOCTORS_KEY });
      queryClient.invalidateQueries({ queryKey: ['admin-doctors'] });
      queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
      queryClient.invalidateQueries({ queryKey: ['doctors'] });
      onDone?.();
    },
    onError: (err) => {
      toast.error('Action failed', getApiError(err).message);
    },
  });
}

const DECISION_COPY: Record<DoctorDecisionAction, { title: string; description: string; confirm: string }> = {
  approve: {
    title: 'Approve',
    description: 'The account will be activated and the doctor will appear in public doctor search.',
    confirm: 'Approve',
  },
  block: {
    title: 'Block',
    description:
      'The doctor will be removed from public search, set offline, and signed out of every active session.',
    confirm: 'Block',
  },
  unblock: {
    title: 'Unblock',
    description:
      'This restores access: the doctor can sign in again and will reappear in public doctor search.',
    confirm: 'Unblock',
  },
};

/** ConfirmModal with an optional reason (max 500 characters) stored only in the audit log. */
export function DoctorDecisionModal({
  decision,
  onClose,
  onConfirm,
  isLoading,
}: {
  decision: DoctorDecision | null;
  onClose: () => void;
  onConfirm: (reason: string) => void;
  isLoading: boolean;
}) {
  const [reason, setReason] = useState('');

  const [prevDecision, setPrevDecision] = useState(decision);
  if (decision !== prevDecision) {
    setPrevDecision(decision);
    setReason('');
  }

  if (!decision) return null;
  const copy = DECISION_COPY[decision.action];
  const name = doctorDisplayName(decision.doctor);
  const tooLong = reason.trim().length > REASON_MAX_LENGTH;

  return (
    <ConfirmModal
      isOpen
      onClose={onClose}
      onConfirm={() => {
        if (!tooLong) onConfirm(reason);
      }}
      isLoading={isLoading}
      title={`${copy.title} ${name}?`}
      description={copy.description}
      confirmLabel={copy.confirm}
      confirmVariant={decision.action === 'block' ? 'danger' : 'primary'}
    >
      <FormField
        label="Reason (optional)"
        htmlFor="doctor-decision-reason"
        hint={`${reason.trim().length} / ${REASON_MAX_LENGTH}`}
        error={tooLong ? `Reason cannot exceed ${REASON_MAX_LENGTH} characters.` : undefined}
      >
        <Textarea
          id="doctor-decision-reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          rows={3}
          placeholder="Recorded in the audit log only"
          error={tooLong ? 'Too long' : undefined}
        />
      </FormField>
    </ConfirmModal>
  );
}
