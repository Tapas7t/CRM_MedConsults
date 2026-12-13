import { useMemo, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, getApiError } from '../../lib/api';
import { useDocumentMeta } from '../../lib/seo';
import { useUnsavedChangesGuard } from '../../lib/useUnsavedChangesGuard';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Textarea } from '../../components/ui/Textarea';
import { FormField } from '../../components/ui/FormField';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import { Skeleton } from '../../components/ui/Skeleton';
import { ErrorState } from '../../components/ui/ErrorState';
import { StatusChip } from '../../components/ui/StatusChip';
import { useToast } from '../../components/ui/Toast';
import type { ApiSuccessResponse, ClinicSettings } from '../../types';

interface SettingsForm {
  clinicName: string;
  address: string;
  phone: string;
  email: string;
  workingHours: string;
  cancellationWindowHours: string;
  maxBookingDaysAhead: string;
}

type SettingsErrors = Partial<Record<keyof SettingsForm, string>>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function toForm(s: ClinicSettings): SettingsForm {
  return {
    clinicName: s.clinicName || '',
    address: s.address || '',
    phone: s.phone || '',
    email: s.email || '',
    workingHours: s.workingHours || '',
    cancellationWindowHours: String(s.cancellationWindowHours ?? ''),
    maxBookingDaysAhead: String(s.maxBookingDaysAhead ?? ''),
  };
}

function intInRange(raw: string, min: number, max: number): boolean {
  if (!/^\d+$/.test(raw.trim())) return false;
  const n = Number(raw);
  return n >= min && n <= max;
}

/** Mirrors the API schema limits for clinic settings. */
export function validateSettings(f: SettingsForm): SettingsErrors {
  const e: SettingsErrors = {};
  if (!f.clinicName.trim()) e.clinicName = 'Clinic name is required.';
  else if (f.clinicName.trim().length > 100) e.clinicName = 'Clinic name cannot exceed 100 characters.';
  if (!f.address.trim()) e.address = 'Address is required.';
  else if (f.address.trim().length > 250) e.address = 'Address cannot exceed 250 characters.';
  if (!f.phone.trim()) e.phone = 'Phone is required.';
  else if (f.phone.trim().length > 25) e.phone = 'Phone cannot exceed 25 characters.';
  if (!EMAIL_PATTERN.test(f.email.trim())) e.email = 'Enter a valid clinic email address.';
  if (!f.workingHours.trim()) e.workingHours = 'Working hours are required.';
  else if (f.workingHours.trim().length > 200) e.workingHours = 'Working hours cannot exceed 200 characters.';
  if (!intInRange(f.cancellationWindowHours, 0, 48))
    e.cancellationWindowHours = 'Enter a whole number of hours from 0 to 48.';
  if (!intInRange(f.maxBookingDaysAhead, 1, 90)) e.maxBookingDaysAhead = 'Enter a whole number of days from 1 to 90.';
  return e;
}

export function AdminSettingsPage() {
  useDocumentMeta('Settings', 'Clinic details and booking rules.');
  const queryClient = useQueryClient();
  const toast = useToast();

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-settings'],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<{ settings: ClinicSettings }>>('/settings');
      return res.data.data.settings;
    },
  });

  const initial = useMemo(() => (data ? toForm(data) : null), [data]);
  const [form, setForm] = useState<SettingsForm | null>(null);
  const [errors, setErrors] = useState<SettingsErrors>({});
  const [confirmOpen, setConfirmOpen] = useState(false);

  const [prevInitial, setPrevInitial] = useState<SettingsForm | null>(null);
  if (initial !== prevInitial) {
    setPrevInitial(initial);
    if (initial) setForm(initial);
  }

  const isDirty = Boolean(form && initial && JSON.stringify(form) !== JSON.stringify(initial));
  const { guardModal } = useUnsavedChangesGuard(isDirty);

  const mutation = useMutation({
    mutationFn: async (f: SettingsForm) => {
      const res = await api.put<ApiSuccessResponse<{ settings: ClinicSettings }>>('/settings', {
        clinicName: f.clinicName.trim(),
        address: f.address.trim(),
        phone: f.phone.trim(),
        email: f.email.trim(),
        workingHours: f.workingHours.trim(),
        cancellationWindowHours: Number(f.cancellationWindowHours),
        maxBookingDaysAhead: Number(f.maxBookingDaysAhead),
      });
      return res.data.data.settings;
    },
    onSuccess: (settings) => {
      queryClient.setQueryData(['admin-settings'], settings);
      queryClient.invalidateQueries({ queryKey: ['publicSettings'] });
      setConfirmOpen(false);
      toast.success('Settings saved', 'Booking rules apply to new bookings within a minute.');
    },
    onError: (err) => {
      const apiError = getApiError(err);
      if (apiError.fields) setErrors(apiError.fields as SettingsErrors);
      setConfirmOpen(false);
      toast.error('Could not save settings', apiError.message);
    },
  });

  const update = (key: keyof SettingsForm, value: string) => {
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!form) return;
    const nextErrors = validateSettings(form);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length === 0) setConfirmOpen(true);
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Settings"
        subtitle="Clinic details shown to patients and the booking rules used for every appointment."
        badge={isDirty ? <StatusChip label="Unsaved changes" variant="warning" /> : undefined}
      />

      {isLoading || (!form && !isError) ? (
        <Card padding="md" className="flex flex-col gap-4" data-testid="settings-skeleton">
          {Array.from({ length: 7 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </Card>
      ) : isError || !form ? (
        <ErrorState title="Could not load settings" message={getApiError(error).message} onRetry={() => refetch()} />
      ) : (
        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-6" aria-label="Clinic settings">
          <Card padding="md" className="flex flex-col gap-4">
            <h2 className="font-headline font-bold text-base text-on-surface">Clinic details</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField label="Clinic name" htmlFor="set-clinicName" required error={errors.clinicName}>
                <Input id="set-clinicName" value={form.clinicName} onChange={(e) => update('clinicName', e.target.value)} error={errors.clinicName} />
              </FormField>
              <FormField label="Phone" htmlFor="set-phone" required error={errors.phone}>
                <Input id="set-phone" value={form.phone} onChange={(e) => update('phone', e.target.value)} error={errors.phone} />
              </FormField>
              <FormField label="Email" htmlFor="set-email" required error={errors.email}>
                <Input id="set-email" type="email" value={form.email} onChange={(e) => update('email', e.target.value)} error={errors.email} />
              </FormField>
              <FormField label="Working hours" htmlFor="set-workingHours" required error={errors.workingHours}>
                <Input id="set-workingHours" value={form.workingHours} onChange={(e) => update('workingHours', e.target.value)} error={errors.workingHours} />
              </FormField>
              <FormField label="Address" htmlFor="set-address" required error={errors.address} className="md:col-span-2">
                <Textarea id="set-address" rows={2} value={form.address} onChange={(e) => update('address', e.target.value)} error={errors.address} />
              </FormField>
            </div>
          </Card>

          <Card padding="md" className="flex flex-col gap-4">
            <h2 className="font-headline font-bold text-base text-on-surface">Booking rules</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                label="Cancellation window (hours)"
                htmlFor="set-cancellationWindowHours"
                hint="0 to 48"
                error={errors.cancellationWindowHours}
              >
                <Input
                  id="set-cancellationWindowHours"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={48}
                  value={form.cancellationWindowHours}
                  onChange={(e) => update('cancellationWindowHours', e.target.value)}
                  error={errors.cancellationWindowHours}
                />
              </FormField>
              <FormField
                label="Max booking days ahead"
                htmlFor="set-maxBookingDaysAhead"
                hint="1 to 90"
                error={errors.maxBookingDaysAhead}
              >
                <Input
                  id="set-maxBookingDaysAhead"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={90}
                  value={form.maxBookingDaysAhead}
                  onChange={(e) => update('maxBookingDaysAhead', e.target.value)}
                  error={errors.maxBookingDaysAhead}
                />
              </FormField>
            </div>
            <p className="text-xs text-on-surface-variant">
              Patients can cancel up to this many hours before their slot, and book up to this many days ahead.
            </p>
          </Card>

          <div className="flex items-center justify-end gap-3">
            <Button
              type="button"
              variant="ghost"
              disabled={!isDirty || mutation.isPending}
              onClick={() => {
                if (initial) setForm(initial);
                setErrors({});
              }}
            >
              Discard changes
            </Button>
            <Button type="submit" variant="primary" disabled={!isDirty} isLoading={mutation.isPending}>
              Save settings
            </Button>
          </div>
        </form>
      )}

      <ConfirmModal
        isOpen={confirmOpen}
        onClose={() => !mutation.isPending && setConfirmOpen(false)}
        onConfirm={() => {
          if (form) mutation.mutate(form);
        }}
        isLoading={mutation.isPending}
        title="Save clinic settings?"
        description="Changes to booking rules apply to new bookings, cancellations and the public website."
        confirmLabel="Save"
        confirmVariant="primary"
      />
      {guardModal}
    </div>
  );
}
