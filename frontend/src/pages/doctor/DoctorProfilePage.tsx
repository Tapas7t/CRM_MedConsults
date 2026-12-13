import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, getApiError } from '../../lib/api';
import { useDocumentMeta } from '../../lib/seo';
import { PageHeader } from '../../components/ui/PageHeader';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Textarea } from '../../components/ui/Textarea';
import { FormField } from '../../components/ui/FormField';
import { StatusChip } from '../../components/ui/StatusChip';
import { Skeleton } from '../../components/ui/Skeleton';
import { Icon } from '../../components/ui/Icon';
import { useToast } from '../../components/ui/Toast';
import { useAuth } from '../../auth/AuthContext';
import { DOCTOR_APPROVAL_LABELS } from '../../lib/labels';
import type { DoctorProfile, User, ApiSuccessResponse } from '../../types';

export function DoctorProfilePage() {
  useDocumentMeta(
    'Doctor Profile',
    'Update professional credentials, consultation fees, clinic room, and contact details.'
  );

  const queryClient = useQueryClient();
  const { user: authUser } = useAuth();
  const { success: showToastSuccess, error: showToastError } = useToast();

  // 1. Fetch current doctor profile and user record
  const { data: doctorProfile, isLoading: isDoctorLoading } = useQuery({
    queryKey: ['doctor-me'],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<DoctorProfile | { doctor: DoctorProfile }>>('/doctors/me');
      const payload = res.data.data;
      return 'doctor' in payload ? payload.doctor : payload;
    },
  });

  const { data: userProfile, isLoading: isUserLoading } = useQuery({
    queryKey: ['user-me'],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<{ user: User }>>('/users/me');
      return res.data.data.user;
    },
  });

  // Form states
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [bio, setBio] = useState('');
  const [qualificationsStr, setQualificationsStr] = useState('');
  const [languagesStr, setLanguagesStr] = useState('');
  const [consultationFee, setConsultationFee] = useState<number>(800);
  const [clinicRoom, setClinicRoom] = useState('');

  const [formError, setFormError] = useState<string | null>(null);
  const [isDirty, setIsDirty] = useState(false);

  // Initialize from fetched records
  const [prevUserProfile, setPrevUserProfile] = useState(userProfile);
  if (userProfile && userProfile !== prevUserProfile) {
    setPrevUserProfile(userProfile);
    setName(userProfile.name || '');
    setPhone(userProfile.phone || '');
  }

  const [prevDoctorProfile, setPrevDoctorProfile] = useState(doctorProfile);
  if (doctorProfile && doctorProfile !== prevDoctorProfile) {
    setPrevDoctorProfile(doctorProfile);
    setBio(doctorProfile.bio || '');
    setQualificationsStr((doctorProfile.qualifications || []).join(', '));
    setLanguagesStr((doctorProfile.languages || []).join(', '));
    setConsultationFee(doctorProfile.consultationFee ?? 800);
    setClinicRoom(doctorProfile.clinicRoom || '');
    setIsDirty(false);
  }

  // Combined Update Mutation
  const updateMutation = useMutation({
    mutationFn: async () => {
      setFormError(null);

      if (name.trim().length < 2) {
        throw new Error('Name must be at least 2 characters');
      }

      const qualifications = qualificationsStr
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      if (qualifications.length === 0) {
        throw new Error('Please list at least one professional qualification');
      }

      const languages = languagesStr
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      // 1. Update user fields (name, phone) via PATCH /users/me
      await api.patch('/users/me', {
        name: name.trim(),
        phone: phone.trim() || undefined,
      });

      // 2. Update doctor fields via PATCH /doctors/me
      await api.patch('/doctors/me', {
        bio: bio.trim(),
        qualifications,
        languages,
        consultationFee: Number(consultationFee),
        clinicRoom: clinicRoom.trim() || 'Room 101',
      });
    },
    onSuccess: () => {
      setIsDirty(false);
      showToastSuccess('Profile updated', 'Your professional information has been saved.');
      queryClient.invalidateQueries({ queryKey: ['doctor-me'] });
      queryClient.invalidateQueries({ queryKey: ['user-me'] });
    },
    onError: (err: unknown) => {
      const apiErr = getApiError(err);
      setFormError(apiErr.message);
      showToastError('Update failed', apiErr.message);
    },
  });

  const isLoading = isDoctorLoading || isUserLoading;

  return (
    <div className="flex flex-col gap-8 pb-16">
      {/* Page Header */}
      <PageHeader
        title="Profile"
        subtitle="Update professional credentials, consultation fees, clinic room, and contact details."
        breadcrumbs={[
          { label: 'Doctor', href: '/doctor' },
          { label: 'Profile' },
        ]}
        actions={
          <Button
            variant="primary"
            onClick={() => updateMutation.mutate()}
            isLoading={updateMutation.isPending}
            disabled={!isDirty || isLoading}
            data-testid="save-profile-btn"
          >
            <Icon name="save" size="sm" />
            <span>Save Profile</span>
          </Button>
        }
      />

      {/* Form Error Alert Banner */}
      {formError && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between gap-3 animate-fadeIn"
        >
          <div className="flex items-center gap-2">
            <Icon name="error" size="md" className="text-rose-600 shrink-0" />
            <span className="font-medium">{formError}</span>
          </div>
          <button
            type="button"
            onClick={() => setFormError(null)}
            className="p-1 text-rose-600 hover:text-rose-800"
          >
            <Icon name="close" size="sm" />
          </button>
        </div>
      )}

      {isLoading ? (
        <div className="space-y-6">
          <Skeleton className="h-40 w-full rounded-2xl" />
          <Skeleton className="h-60 w-full rounded-2xl" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column: Read-Only Clinical Credentials Card */}
          <div className="lg:col-span-1 flex flex-col gap-6">
            <Card className="p-6 flex flex-col gap-5 bg-teal-50/20 border-teal-100">
              <div className="flex items-center justify-between border-b border-teal-100 pb-3">
                <h2 className="text-sm font-bold font-headline text-on-surface uppercase tracking-wider">
                  Registration & Verification
                </h2>
                <StatusChip
                  label={
                    doctorProfile?.approvalStatus
                      ? DOCTOR_APPROVAL_LABELS[doctorProfile.approvalStatus] || doctorProfile.approvalStatus
                      : 'Pending'
                  }
                  variant={
                    doctorProfile?.approvalStatus === 'approved'
                      ? 'success'
                      : doctorProfile?.approvalStatus === 'blocked'
                      ? 'error'
                      : 'warning'
                  }
                />
              </div>

              <div className="flex flex-col gap-4 text-xs">
                <div>
                  <span className="text-on-surface-variant font-semibold block mb-1">Medical Specialty</span>
                  <div
                    data-testid="doctor-specialty-display"
                    className="p-2.5 rounded-xl bg-white border border-teal-100 font-bold text-primary text-sm"
                  >
                    {doctorProfile?.specialty || 'General Practice'}
                  </div>
                </div>

                <div>
                  <span className="text-on-surface-variant font-semibold block mb-1">
                    State Council Registration No.
                  </span>
                  <div
                    data-testid="doctor-regno-display"
                    className="p-2.5 rounded-xl bg-white border border-teal-100 font-mono text-xs font-semibold text-on-surface"
                  >
                    {doctorProfile?.registrationNo || 'MMC-XXXXX'}
                  </div>
                  <p className="text-[10px] text-on-surface-variant mt-1">
                    Verified against medical registry. To amend, contact administration.
                  </p>
                </div>

                <div>
                  <span className="text-on-surface-variant font-semibold block mb-1">Account Email</span>
                  <div className="p-2.5 rounded-xl bg-white border border-teal-100 text-xs font-mono text-on-surface">
                    {userProfile?.email || authUser?.email}
                  </div>
                </div>
              </div>
            </Card>
          </div>

          {/* Right Column: Editable Profile Information */}
          <div className="lg:col-span-2 flex flex-col gap-6">
            {/* 1. Clinician Personal Contact Information */}
            <Card className="p-6 flex flex-col gap-4">
              <h2 className="text-base font-bold font-headline text-on-surface">
                Personal & Contact Details
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label="Full Name *" required>
                  <Input
                    value={name}
                    onChange={(e) => {
                      setIsDirty(true);
                      setName(e.target.value);
                    }}
                    placeholder="e.g. Dr. Ramesh Gupta"
                  />
                </FormField>

                <FormField label="Phone Number">
                  <Input
                    value={phone}
                    onChange={(e) => {
                      setIsDirty(true);
                      setPhone(e.target.value);
                    }}
                    placeholder="+91 98200 12345"
                  />
                </FormField>
              </div>
            </Card>

            {/* 2. Practice & Consultation Details */}
            <Card className="p-6 flex flex-col gap-4">
              <h2 className="text-base font-bold font-headline text-on-surface">
                Practice & Consultation Settings
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  label="Consultation Fee (₹ INR) *"
                  required
                  hint="Standard rate payable at clinic desk"
                >
                  <Input
                    type="number"
                    min={0}
                    step={50}
                    value={consultationFee}
                    onChange={(e) => {
                      setIsDirty(true);
                      setConsultationFee(Math.max(0, parseInt(e.target.value, 10) || 0));
                    }}
                  />
                </FormField>

                <FormField label="Assigned Clinic Room" hint="e.g. Room 102, ENT Suite">
                  <Input
                    value={clinicRoom}
                    onChange={(e) => {
                      setIsDirty(true);
                      setClinicRoom(e.target.value);
                    }}
                    placeholder="Room 101"
                  />
                </FormField>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  label="Qualifications *"
                  required
                  hint="Comma-separated list (e.g. MBBS, MS (ENT), DNB)"
                >
                  <Input
                    value={qualificationsStr}
                    onChange={(e) => {
                      setIsDirty(true);
                      setQualificationsStr(e.target.value);
                    }}
                    placeholder="MBBS, MS, DNB"
                  />
                </FormField>

                <FormField
                  label="Spoken Languages"
                  hint="Comma-separated (e.g. English, Hindi, Marathi)"
                >
                  <Input
                    value={languagesStr}
                    onChange={(e) => {
                      setIsDirty(true);
                      setLanguagesStr(e.target.value);
                    }}
                    placeholder="English, Hindi, Marathi"
                  />
                </FormField>
              </div>

              <FormField
                label="Professional Biography"
                hint="Displayed on the public specialist directory (max 1000 characters)"
              >
                <Textarea
                  value={bio}
                  onChange={(e) => {
                    setIsDirty(true);
                    setBio(e.target.value);
                  }}
                  rows={4}
                  placeholder="Summarize your clinical experience, special interests, and approach to patient care..."
                />
              </FormField>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
