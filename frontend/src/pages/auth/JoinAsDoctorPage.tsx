import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link } from 'react-router-dom';
import { api, getApiError } from '../../lib/api';
import { useDocumentMeta } from '../../lib/seo';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { FormField } from '../../components/ui/FormField';
import { Textarea } from '../../components/ui/Textarea';
import { Select } from '../../components/ui/Select';
import { Card } from '../../components/ui/Card';

const joinDoctorSchema = z.object({
  name: z.string().trim().min(2, 'Full name is required (at least 2 characters)'),
  email: z.string().trim().email('Please enter a valid email address'),
  phone: z
    .string()
    .trim()
    .min(10, 'Phone number must be at least 10 digits')
    .max(15, 'Phone number cannot exceed 15 digits'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters long')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number')
    .regex(/[^A-Za-z0-9]/, 'Password must contain at least one special character'),
  specialty: z.string().trim().min(2, 'Specialty is required'),
  qualifications: z.string().trim().min(2, 'Qualifications are required (e.g. MBBS, MD)'),
  registrationNo: z.string().trim().min(2, 'Medical registration number is required'),
  experienceYears: z
    .string()
    .refine((v) => !isNaN(Number(v)) && Number(v) >= 0, 'Experience must be a positive number'),
  consultationFee: z
    .string()
    .refine((v) => !isNaN(Number(v)) && Number(v) >= 0, 'Consultation fee must be a valid amount'),
  languages: z.string().trim().min(2, 'Languages spoken are required (e.g. English, Hindi)'),
  clinicRoom: z.string().trim().optional(),
  bio: z.string().trim().optional(),
});

type JoinDoctorFormData = z.infer<typeof joinDoctorSchema>;

export function JoinAsDoctorPage() {
  useDocumentMeta(
    'Join as a Doctor',
    'Apply to join MedConsults specialist physician panel at our Bandra West clinic.'
  );

  const [submitted, setSubmitted] = useState(false);
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<JoinDoctorFormData>({
    resolver: zodResolver(joinDoctorSchema),
    defaultValues: {
      name: '',
      email: '',
      phone: '',
      password: '',
      specialty: 'Cardiology',
      qualifications: 'MBBS, MD',
      registrationNo: '',
      experienceYears: '5',
      consultationFee: '800',
      languages: 'English, Hindi, Marathi',
      clinicRoom: 'Room 101',
      bio: '',
    },
  });

  const onSubmit = async (data: JoinDoctorFormData) => {
    setGeneralError(null);
    try {
      const qualificationsArray = data.qualifications
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const languagesArray = data.languages
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      await api.post('/auth/register-doctor', {
        name: data.name,
        email: data.email,
        phone: data.phone,
        password: data.password,
        specialty: data.specialty,
        qualifications: qualificationsArray.length > 0 ? qualificationsArray : ['MBBS'],
        registrationNo: data.registrationNo,
        experienceYears: parseInt(data.experienceYears, 10) || 0,
        consultationFee: parseInt(data.consultationFee, 10) || 500,
        languages: languagesArray.length > 0 ? languagesArray : ['English', 'Hindi'],
        clinicRoom: data.clinicRoom || 'Room 101',
        bio: data.bio || undefined,
      });

      setSubmitted(true);
    } catch (err: unknown) {
      const apiErr = getApiError(err);
      if (apiErr.code === 'CONFLICT') {
        setError('email', { message: 'An account with this email address already exists.' });
      } else if (apiErr.fields) {
        Object.entries(apiErr.fields).forEach(([field, msg]) => {
          if (field in data) {
            setError(field as keyof JoinDoctorFormData, { message: msg });
          }
        });
      } else {
        setGeneralError(apiErr.message || 'Registration failed. Please check the provided information.');
      }
    }
  };

  if (submitted) {
    return (
      <Card variant="elevated" padding="lg" className="w-full flex flex-col items-center text-center gap-5">
        <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center">
          <span className="material-symbols-outlined text-3xl">pending_actions</span>
        </div>

        <div className="flex flex-col gap-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-amber-100 text-amber-800 text-xs font-bold uppercase tracking-wider mx-auto">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-600" />
            Application Received • Pending Review
          </div>
          <h1 className="font-headline text-2xl font-bold text-on-surface tracking-tight mt-1">
            Doctor Profile Under Review
          </h1>
          <p className="text-xs sm:text-sm text-on-surface-variant max-w-md leading-relaxed">
            Thank you for applying to practice at MedConsults Clinic. Your profile and medical registration credentials have been submitted with pending status.
          </p>
        </div>

        <div className="p-4 rounded-xl bg-surface-container-low border border-outline-variant/30 text-xs text-on-surface-variant text-left flex flex-col gap-2 w-full">
          <div className="flex items-center gap-2 font-bold text-on-surface">
            <span className="material-symbols-outlined text-secondary text-base">verified</span>
            <span>Administrative Credential Verification</span>
          </div>
          <p className="leading-relaxed">
            Our clinic administrator reviews state medical council registrations, super-specialty degrees, and room allocations. Once approved, you will receive an activation email and your in-clinic consultation calendar will go live.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 w-full pt-2">
          <Link to="/" className="flex-1">
            <Button variant="outline" size="md" className="w-full">
              Back to Home
            </Button>
          </Link>
          <Link to="/sign-in" className="flex-1">
            <Button variant="primary" size="md" className="w-full font-bold">
              Sign In
            </Button>
          </Link>
        </div>
      </Card>
    );
  }

  return (
    <Card variant="elevated" padding="lg" className="w-full flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col items-center text-center gap-2">
        <div className="w-12 h-12 rounded-2xl bg-secondary-container/40 flex items-center justify-center shadow-xs">
          <span className="material-symbols-outlined text-secondary text-2xl">
            stethoscope
          </span>
        </div>
        <div className="flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-surface-container-low text-secondary text-xs font-semibold uppercase tracking-wider">
          <span className="w-1.5 h-1.5 rounded-full bg-secondary" />
          Clinician Onboarding
        </div>
        <h1 className="font-headline text-2xl font-bold text-on-surface tracking-tight mt-1">
          Join the Specialist Panel
        </h1>
        <p className="text-xs sm:text-sm text-on-surface-variant max-w-md">
          Register your credentials to consult patients at our Bandra West facility.
        </p>
      </div>

      {generalError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 p-3.5 rounded-xl bg-error-container/30 border border-error/20 text-on-error-container text-xs animate-fadeIn"
        >
          <span className="material-symbols-outlined text-error text-[18px] shrink-0 mt-0.5">
            error
          </span>
          <span className="leading-snug">{generalError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
        {/* Personal Details */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Full Name" htmlFor="doc-name" error={errors.name?.message} required>
            <Input
              id="doc-name"
              placeholder="Dr. Ananya Rao"
              error={errors.name?.message}
              {...register('name')}
            />
          </FormField>

          <FormField label="Email Address" htmlFor="doc-email" error={errors.email?.message} required>
            <Input
              id="doc-email"
              type="email"
              placeholder="dr.ananya@example.com"
              error={errors.email?.message}
              {...register('email')}
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Phone Number" htmlFor="doc-phone" error={errors.phone?.message} required>
            <Input
              id="doc-phone"
              type="tel"
              placeholder="+91 98201 99999"
              error={errors.phone?.message}
              {...register('phone')}
            />
          </FormField>

          <FormField label="Password" htmlFor="doc-password" error={errors.password?.message} required>
            <Input
              id="doc-password"
              type={showPassword ? 'text' : 'password'}
              placeholder="Min 8 chars with symbols"
              rightIcon={
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  className="p-1 text-on-surface-variant hover:text-on-surface"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  <span className="material-symbols-outlined text-[18px]">
                    {showPassword ? 'visibility_off' : 'visibility'}
                  </span>
                </button>
              }
              error={errors.password?.message}
              {...register('password')}
            />
          </FormField>
        </div>

        {/* Professional Details */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Specialty" htmlFor="doc-specialty" error={errors.specialty?.message} required>
            <Select
              id="doc-specialty"
              options={[
                { value: 'Cardiology', label: 'Cardiology' },
                { value: 'Dermatology', label: 'Dermatology' },
                { value: 'Orthopedics', label: 'Orthopedics' },
                { value: 'Pediatrics', label: 'Pediatrics' },
                { value: 'General Medicine', label: 'General Medicine' },
                { value: 'Gynecology', label: 'Gynecology' },
                { value: 'ENT', label: 'ENT' },
                { value: 'Neurology', label: 'Neurology' },
              ]}
              error={errors.specialty?.message}
              {...register('specialty')}
            />
          </FormField>

          <FormField
            label="Registration No."
            htmlFor="doc-reg"
            error={errors.registrationNo?.message}
            required
            hint="e.g. MMC-2015-8849"
          >
            <Input
              id="doc-reg"
              placeholder="MMC-2015-8849"
              error={errors.registrationNo?.message}
              {...register('registrationNo')}
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField
            label="Qualifications"
            htmlFor="doc-qual"
            error={errors.qualifications?.message}
            required
            hint="Comma-separated"
          >
            <Input
              id="doc-qual"
              placeholder="MBBS, MD Cardiology"
              error={errors.qualifications?.message}
              {...register('qualifications')}
            />
          </FormField>

          <FormField
            label="Languages Spoken"
            htmlFor="doc-lang"
            error={errors.languages?.message}
            required
            hint="Comma-separated"
          >
            <Input
              id="doc-lang"
              placeholder="English, Hindi, Marathi"
              error={errors.languages?.message}
              {...register('languages')}
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <FormField
            label="Experience (Years)"
            htmlFor="doc-exp"
            error={errors.experienceYears?.message}
            required
          >
            <Input
              id="doc-exp"
              type="number"
              min="0"
              placeholder="10"
              error={errors.experienceYears?.message}
              {...register('experienceYears')}
            />
          </FormField>

          <FormField
            label="Consultation Fee (₹)"
            htmlFor="doc-fee"
            error={errors.consultationFee?.message}
            required
          >
            <Input
              id="doc-fee"
              type="number"
              min="0"
              placeholder="800"
              error={errors.consultationFee?.message}
              {...register('consultationFee')}
            />
          </FormField>

          <FormField
            label="Clinic Room"
            htmlFor="doc-room"
            error={errors.clinicRoom?.message}
            hint="Optional"
          >
            <Input
              id="doc-room"
              placeholder="Room 101"
              error={errors.clinicRoom?.message}
              {...register('clinicRoom')}
            />
          </FormField>
        </div>

        <FormField label="Professional Bio" htmlFor="doc-bio" error={errors.bio?.message}>
          <Textarea
            id="doc-bio"
            rows={2}
            placeholder="Brief description of clinical experience and sub-specialty focus..."
            error={errors.bio?.message}
            {...register('bio')}
          />
        </FormField>

        <Button
          type="submit"
          variant="primary"
          size="lg"
          isLoading={isSubmitting}
          className="w-full mt-2 font-bold"
        >
          Submit Doctor Application
        </Button>

        <div className="text-center text-xs text-on-surface-variant pt-2 border-t border-surface-container-high">
          <span>Already registered? </span>
          <Link to="/sign-in" className="text-secondary font-bold hover:underline">
            Sign In to Portal
          </Link>
        </div>
      </form>
    </Card>
  );
}
