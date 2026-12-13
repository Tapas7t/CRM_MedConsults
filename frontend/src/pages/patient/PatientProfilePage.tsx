import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../auth/AuthContext';
import { api, getApiError } from '../../lib/api';
import { useDocumentMeta } from '../../lib/seo';
import { formatKolkataDate } from '../../lib/date';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { Skeleton } from '../../components/ui/Skeleton';
import type { PatientRecord, ApiSuccessResponse, User } from '../../types';

export function PatientProfilePage() {
  useDocumentMeta(
    'My Profile',
    'Manage your contact details, check your email verification status, and view your patient record summary.'
  );

  const { user, refreshUser } = useAuth();
  const queryClient = useQueryClient();

  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // Resend verification email state
  const [resendSuccess, setResendSuccess] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);

  // Fetch demographic patient record
  const {
    data: patientData,
    isLoading: isPatientLoading,
    refetch: refetchPatient,
  } = useQuery({
    queryKey: ['patient', 'me'],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<{ patient: PatientRecord }>>('/patients/me');
      return res.data.data.patient;
    },
    retry: false,
  });

  // Keep form state in sync with user
  const [prevUser, setPrevUser] = useState(user);
  if (user && user !== prevUser) {
    setPrevUser(user);
    setName(user.name);
    setPhone(user.phone || '');
  }

  // Mutation for updating own name & phone
  const updateProfileMutation = useMutation({
    mutationFn: async (payload: { name: string; phone: string }) => {
      const res = await api.patch<ApiSuccessResponse<{ user: User }>>('/users/me', payload);
      return res.data.data.user;
    },
    onSuccess: async () => {
      setFormSuccess('Your profile details have been successfully updated.');
      setFormError(null);
      await refreshUser();
      queryClient.invalidateQueries({ queryKey: ['patient', 'me'] });
      setTimeout(() => setFormSuccess(null), 5000);
    },
    onError: (err: unknown) => {
      const apiErr = getApiError(err);
      setFormError(apiErr.message || 'Unable to update profile.');
      setFormSuccess(null);
    },
  });

  // Mutation for resending verification email
  const resendVerificationMutation = useMutation({
    mutationFn: async () => {
      await api.post('/auth/resend-verification');
    },
    onSuccess: () => {
      setResendSuccess('Verification email sent. Please check your inbox.');
      setResendError(null);
      setTimeout(() => setResendSuccess(null), 6000);
    },
    onError: (err: unknown) => {
      const apiErr = getApiError(err);
      setResendError(apiErr.message || 'Failed to send verification email.');
      setResendSuccess(null);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormSuccess(null);
    setFormError(null);

    const trimmedName = name.trim();
    const trimmedPhone = phone.trim();

    if (!trimmedName || trimmedName.length < 2) {
      setFormError('Name must be at least 2 characters long.');
      return;
    }

    if (!trimmedPhone || trimmedPhone.length < 10) {
      setFormError('Phone number must be at least 10 digits.');
      return;
    }

    updateProfileMutation.mutate({
      name: trimmedName,
      phone: trimmedPhone,
    });
  };

  return (
    <div className="flex flex-col gap-6 max-w-3xl mx-auto w-full">
      {/* Header */}
      <div>
        <h1 className="font-headline text-2xl sm:text-3xl font-bold text-on-surface tracking-tight">
          Patient Profile
        </h1>
        <p className="text-xs sm:text-sm text-on-surface-variant mt-1">
          Review your registered contact details and official clinic registration records.
        </p>
      </div>

      {user?.isDemo && (
        <div
          role="note"
          className="p-3.5 rounded-2xl bg-secondary-container/50 border border-outline-variant/40 text-xs text-on-secondary-container"
        >
          <span className="font-bold">Demo account:</span> Email, password, and account deletion controls are disabled for demo accounts.
        </div>
      )}

      {/* Email Verification Banner */}
      {user && !user.emailVerified && (
        <div className="p-4 rounded-2xl bg-warning-container/30 border border-warning/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-warning text-xl shrink-0">
              mark_email_unread
            </span>
            <div className="flex flex-col">
              <span className="font-bold text-on-surface">
                Your email address is unverified ({user.email})
              </span>
              <span className="text-on-surface-variant">
                Please verify your email to unlock all self-service booking capabilities.
              </span>
            </div>
          </div>

          <Button
            variant="secondary"
            size="sm"
            onClick={() => resendVerificationMutation.mutate()}
            disabled={resendVerificationMutation.isPending}
            className="shrink-0 self-start sm:self-auto text-xs"
          >
            {resendVerificationMutation.isPending ? 'Sending...' : 'Resend verification link'}
          </Button>
        </div>
      )}

      {resendSuccess && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
          <span className="material-symbols-outlined text-base">check_circle</span>
          <span>{resendSuccess}</span>
        </div>
      )}

      {resendError && (
        <div className="p-3.5 rounded-xl bg-error-container/30 border border-error/30 text-error text-xs font-semibold flex items-center gap-2">
          <span className="material-symbols-outlined text-base">error</span>
          <span>{resendError}</span>
        </div>
      )}

      {/* Profile Edit Form */}
      <Card variant="default" padding="lg">
        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div className="border-b border-teal-50 pb-3">
            <h2 className="font-headline text-lg font-bold text-on-surface">
              Personal Contact Information
            </h2>
            <p className="text-xs text-on-surface-variant">
              Update your name and primary phone number used for SMS consultation notifications.
            </p>
          </div>

          {formSuccess && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
              <span className="material-symbols-outlined text-base">check_circle</span>
              <span>{formSuccess}</span>
            </div>
          )}

          {formError && (
            <div className="p-3.5 rounded-xl bg-error-container/30 border border-error/30 text-error text-xs font-semibold flex items-center gap-2">
              <span className="material-symbols-outlined text-base">error</span>
              <span>{formError}</span>
            </div>
          )}

          {/* Full Name */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="profile-name" className="text-xs font-semibold text-on-surface">
              Full Name
            </label>
            <Input
              id="profile-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Rahul Sharma"
            />
          </div>

          {/* Primary Phone */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="profile-phone" className="text-xs font-semibold text-on-surface">
              Primary Phone Number
            </label>
            <Input
              id="profile-phone"
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="e.g. 9820098200"
            />
            <span className="text-[11px] text-on-surface-variant">
              10-digit Indian mobile number for OPD alerts
            </span>
          </div>

          {/* Email (Read-Only) */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-on-surface flex items-center justify-between">
              <span>Email Address</span>
              {user?.emailVerified ? (
                <Badge variant="success" size="sm" className="gap-1">
                  <span className="material-symbols-outlined text-[10px]">check</span>
                  <span>Verified</span>
                </Badge>
              ) : (
                <Badge variant="warning" size="sm" className="gap-1">
                  <span className="material-symbols-outlined text-[10px]">warning</span>
                  <span>Unverified</span>
                </Badge>
              )}
            </label>
            <input
              type="email"
              disabled
              value={user?.email || ''}
              className="w-full px-3.5 py-2.5 rounded-xl border border-teal-100 bg-slate-50 text-xs text-on-surface-variant cursor-not-allowed select-none"
            />
            <span className="text-[11px] text-on-surface-variant">
              Email address cannot be changed directly. Contact reception staff if your email has changed.
            </span>
          </div>

          <div className="pt-2 flex justify-end">
            <Button
              type="submit"
              variant="primary"
              size="md"
              disabled={updateProfileMutation.isPending}
            >
              {updateProfileMutation.isPending ? 'Saving changes...' : 'Save changes'}
            </Button>
          </div>
        </form>
      </Card>

      {/* Patient Demographic Summary (Read-Only) */}
      <Card variant="default" padding="lg" className="flex flex-col gap-4">
        <div className="border-b border-teal-50 pb-3 flex items-center justify-between">
          <div>
            <h2 className="font-headline text-lg font-bold text-on-surface">
              Clinic Record Summary
            </h2>
            <p className="text-xs text-on-surface-variant">
              Permanent clinical identification stored at MedConsults Clinic reception.
            </p>
          </div>
          {patientData?.patientCode && (
            <Badge variant="teal" size="md" className="font-mono font-bold">
              {patientData.patientCode}
            </Badge>
          )}
        </div>

        {isPatientLoading ? (
          <div className="grid grid-cols-2 gap-4">
            <Skeleton variant="rectangular" height="40px" className="rounded-xl" />
            <Skeleton variant="rectangular" height="40px" className="rounded-xl" />
          </div>
        ) : patientData ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div className="p-3 rounded-xl bg-surface-container-low border border-teal-100/70 flex flex-col gap-1">
              <span className="text-[11px] text-on-surface-variant">Patient Code</span>
              <span className="font-bold font-mono text-on-surface text-sm">
                {patientData.patientCode || 'Not Assigned'}
              </span>
            </div>

            <div className="p-3 rounded-xl bg-surface-container-low border border-teal-100/70 flex flex-col gap-1">
              <span className="text-[11px] text-on-surface-variant">Date of Birth</span>
              <span className="font-bold text-on-surface text-sm">
                {(patientData.dob || patientData.dateOfBirth)
                  ? formatKolkataDate((patientData.dob || patientData.dateOfBirth) as string, {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })
                  : 'Not Recorded'}
              </span>
            </div>

            <div className="p-3 rounded-xl bg-surface-container-low border border-teal-100/70 flex flex-col gap-1">
              <span className="text-[11px] text-on-surface-variant">Gender</span>
              <span className="font-bold text-on-surface text-sm capitalize">
                {patientData.gender || 'Not Specified'}
              </span>
            </div>
          </div>
        ) : (
          <div className="p-4 rounded-xl bg-slate-50 text-xs text-on-surface-variant flex items-center justify-between">
            <span>Clinic record will be initialized upon your first check-in at reception.</span>
            <Button variant="ghost" size="sm" onClick={() => refetchPatient()}>
              Check status
            </Button>
          </div>
        )}

        <p className="text-[11px] text-on-surface-variant italic mt-1">
          To update your registered legal date of birth or gender, please present official identification at the clinic reception.
        </p>
      </Card>
    </div>
  );
}
