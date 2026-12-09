import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate } from 'react-router-dom';
import { api, getApiError } from '../../lib/api';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { FormField } from '../../components/ui/FormField';
import { Card } from '../../components/ui/Card';

const signUpSchema = z.object({
  name: z.string().trim().min(2, 'Full name must be at least 2 characters'),
  email: z.string().trim().email('Please enter a valid email address'),
  phone: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, 'Please enter a valid 10-digit Indian mobile number'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
});

type SignUpFormData = z.infer<typeof signUpSchema>;

export function SignUpPage() {
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [passwordValue, setPasswordValue] = useState('');
  const [generalError, setGeneralError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<SignUpFormData>({
    resolver: zodResolver(signUpSchema),
    defaultValues: {
      name: '',
      email: '',
      phone: '',
      password: '',
    },
  });

  const getPasswordStrength = (pwd: string) => {
    let score = 0;
    if (pwd.length >= 8) score++;
    if (/[A-Z]/.test(pwd)) score++;
    if (/[a-z]/.test(pwd)) score++;
    if (/[0-9]/.test(pwd)) score++;
    if (/[^A-Za-z0-9]/.test(pwd)) score++;

    if (score <= 1) return { label: 'Weak', color: 'bg-red-500', width: '20%' };
    if (score === 2 || score === 3)
      return { label: 'Moderate', color: 'bg-amber-500', width: '60%' };
    return { label: 'Strong', color: 'bg-emerald-500', width: '100%' };
  };

  const strength = getPasswordStrength(passwordValue);

  const onSubmit = async (data: SignUpFormData) => {
    setGeneralError(null);
    try {
      await api.post('/auth/register', {
        name: data.name,
        email: data.email,
        phone: `+91${data.phone}`,
        password: data.password,
      });

      navigate('/check-email', { state: { email: data.email } });
    } catch (err: unknown) {
      const apiErr = getApiError(err);
      if (apiErr.code === 'CONFLICT') {
        setError('email', {
          message: 'An account with this email address already exists. Please sign in instead.',
        });
      } else if (apiErr.fields) {
        Object.entries(apiErr.fields).forEach(([field, msg]) => {
          if (field === 'name' || field === 'email' || field === 'phone' || field === 'password') {
            setError(field, { message: msg });
          }
        });
      } else {
        setGeneralError(apiErr.message || 'Unable to register patient account.');
      }
    }
  };

  return (
    <Card variant="elevated" padding="lg" className="w-full flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col items-center text-center gap-2">
        <div className="w-12 h-12 rounded-2xl bg-secondary-container/40 flex items-center justify-center shadow-xs">
          <span className="material-symbols-outlined text-secondary text-2xl">
            person_add
          </span>
        </div>
        <div className="flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-secondary-container/30 text-on-secondary-container text-xs font-semibold uppercase tracking-wider">
          <span className="w-1.5 h-1.5 rounded-full bg-secondary" />
          Patient Registration
        </div>
        <h1 className="font-headline text-2xl font-bold text-on-surface tracking-tight mt-1">
          Join MedConsults
        </h1>
        <p className="text-sm text-on-surface-variant max-w-sm">
          Reserve in-clinic consultations with ₹0 advance fee and track real-time OPD queues.
        </p>
      </div>

      {/* Value Proposition Ribbon */}
      <div className="grid grid-cols-3 gap-2 p-2 bg-surface-container-low rounded-xl text-center text-xs">
        <div className="flex flex-col items-center p-2 rounded-lg bg-surface-container-lowest shadow-xs">
          <span className="material-symbols-outlined text-secondary text-[18px]">
            currency_rupee
          </span>
          <span className="font-bold text-on-surface mt-1">Pay at Clinic</span>
          <span className="text-[10px] text-on-surface-variant">Zero prepay</span>
        </div>
        <div className="flex flex-col items-center p-2 rounded-lg bg-surface-container-lowest shadow-xs">
          <span className="material-symbols-outlined text-secondary text-[18px]">
            browse_activity
          </span>
          <span className="font-bold text-on-surface mt-1">Live Queue</span>
          <span className="text-[10px] text-on-surface-variant">Digital token</span>
        </div>
        <div className="flex flex-col items-center p-2 rounded-lg bg-surface-container-lowest shadow-xs">
          <span className="material-symbols-outlined text-secondary text-[18px]">
            medical_services
          </span>
          <span className="font-bold text-on-surface mt-1">Top Doctors</span>
          <span className="text-[10px] text-on-surface-variant">Bandra West</span>
        </div>
      </div>

      {/* General Error Alert */}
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

      {/* Sign Up Form */}
      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
        <FormField label="Full Name" htmlFor="signup-name" error={errors.name?.message}>
          <Input
            id="signup-name"
            placeholder="e.g. Rahul Sharma"
            leftIcon={<span className="material-symbols-outlined text-[18px]">person</span>}
            error={errors.name?.message}
            {...register('name')}
          />
        </FormField>

        <FormField label="Email Address" htmlFor="signup-email" error={errors.email?.message}>
          <Input
            id="signup-email"
            type="email"
            placeholder="name@example.com"
            leftIcon={<span className="material-symbols-outlined text-[18px]">mail</span>}
            error={errors.email?.message}
            {...register('email')}
          />
        </FormField>

        <FormField label="Mobile Number" htmlFor="signup-phone" error={errors.phone?.message}>
          <div className="relative flex items-center w-full">
            <div className="absolute left-2 flex items-center gap-1 px-2.5 py-1 bg-surface-container-high rounded-lg text-on-surface text-xs font-semibold select-none pointer-events-none">
              <span>+91</span>
            </div>
            <Input
              id="signup-phone"
              type="tel"
              placeholder="98201 12345"
              className="pl-16"
              error={errors.phone?.message}
              {...register('phone')}
            />
          </div>
        </FormField>

        <FormField label="Password" htmlFor="signup-password" error={errors.password?.message}>
          <Input
            id="signup-password"
            type={showPassword ? 'text' : 'password'}
            placeholder="At least 8 characters"
            leftIcon={<span className="material-symbols-outlined text-[18px]">lock</span>}
            rightIcon={
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="text-on-surface-variant hover:text-on-surface p-1 focus:outline-none"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                <span className="material-symbols-outlined text-[18px]">
                  {showPassword ? 'visibility_off' : 'visibility'}
                </span>
              </button>
            }
            error={errors.password?.message}
            {...register('password', {
              onChange: (e) => setPasswordValue(e.target.value),
            })}
          />
          {passwordValue && (
            <div className="mt-2 p-2.5 bg-surface-container-low rounded-xl flex flex-col gap-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-on-surface-variant text-[11px]">Password Strength:</span>
                <span className="font-bold text-[11px] text-on-surface">{strength.label}</span>
              </div>
              <div className="w-full h-1.5 bg-surface-container-high rounded-full overflow-hidden">
                <div
                  className={`h-full ${strength.color} transition-all duration-300`}
                  style={{ width: strength.width }}
                />
              </div>
            </div>
          )}
        </FormField>

        <Button
          type="submit"
          variant="primary"
          size="lg"
          isLoading={isSubmitting}
          className="w-full mt-2"
        >
          Create Patient Account
        </Button>
      </form>

      {/* Switch to Sign In */}
      <div className="text-center text-xs text-on-surface-variant pt-2 border-t border-surface-container-high">
        <span>Already have an account? </span>
        <Link to="/sign-in" className="text-secondary font-bold hover:underline">
          Sign In
        </Link>
      </div>
    </Card>
  );
}
