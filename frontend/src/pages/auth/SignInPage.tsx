import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth, getDefaultRouteForRole } from '../../auth/AuthContext';
import { usePublicSettings } from '../../lib/usePublicSettings';
import { usePublicConfig } from '../../lib/usePublicConfig';
import { useDocumentMeta } from '../../lib/seo';
import { DemoMenu } from '../../components/DemoMenu';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { FormField } from '../../components/ui/FormField';
import { Card } from '../../components/ui/Card';

const signInSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

type SignInFormData = z.infer<typeof signInSchema>;

export function SignInPage() {
  useDocumentMeta(
    'Sign In',
    'Sign in to access your MedConsults patient, doctor, or clinic staff portal.'
  );

  const { login } = useAuth();
  const { data: settings } = usePublicSettings();
  const { data: publicConfig } = usePublicConfig();
  const navigate = useNavigate();
  const location = useLocation();

  const [showPassword, setShowPassword] = useState(false);
  const [generalError, setGeneralError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<SignInFormData>({
    resolver: zodResolver(signInSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  const onSubmit = async (data: SignInFormData) => {
    setGeneralError(null);
    try {
      const user = await login(data.email, data.password);

      if (user.role === 'patient' && !user.emailVerified) {
        navigate('/check-email', { state: { email: user.email } });
        return;
      }

      if (user.role === 'doctor' && user.status === 'pending') {
        setGeneralError(
          'Your doctor profile is awaiting administrative credential verification. You will be notified once activated.'
        );
        return;
      }

      const fromObj = (location.state as { from?: { pathname: string; search?: string } })?.from;
      const target = fromObj
        ? `${fromObj.pathname}${fromObj.search || ''}`
        : getDefaultRouteForRole(user.role);
      navigate(target, { replace: true, state: location.state });
    } catch (err: unknown) {
      const apiErr = err as { code?: string; message?: string; fields?: Record<string, string> };
      if (apiErr.code === 'ACCOUNT_LOCKED') {
        setGeneralError(
          apiErr.message || 'Account is locked due to multiple failed login attempts. Please try again after 15 minutes.'
        );
      } else if (apiErr.code === 'RATE_LIMIT_EXCEEDED') {
        setGeneralError('Too many attempts. Please wait a moment before trying again.');
      } else if (apiErr.code === 'FORBIDDEN') {
        setGeneralError('This account has been deactivated. Please contact clinic administration.');
      } else if (apiErr.fields) {
        Object.entries(apiErr.fields).forEach(([field, msg]) => {
          if (field === 'email' || field === 'password') {
            setError(field, { message: msg });
          }
        });
      } else {
        setGeneralError(apiErr.message || 'Invalid email or password.');
      }
    }
  };

  const demoEnabled = Boolean(publicConfig?.demoMode || settings?.demoEnabled);

  return (
    <Card variant="elevated" padding="lg" className="w-full flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col items-center text-center gap-2">
        <div className="w-12 h-12 rounded-2xl bg-secondary-container/40 flex items-center justify-center shadow-xs">
          <span className="material-symbols-outlined text-secondary text-2xl">
            medical_services
          </span>
        </div>
        <div className="flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-surface-container-low text-secondary text-xs font-semibold uppercase tracking-wider">
          <span className="w-1.5 h-1.5 rounded-full bg-secondary" />
          Clinical Portal Gateway
        </div>
        <h1 className="font-headline text-2xl font-bold text-on-surface tracking-tight mt-1">
          Sign In to MedConsults
        </h1>
        <p className="text-xs sm:text-sm text-on-surface-variant max-w-sm">
          Access your confirmed appointments, specialist schedules, and records.
        </p>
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
          <div className="flex flex-col gap-0.5">
            <span className="font-bold text-error">Authentication notice</span>
            <span className="text-on-surface-variant leading-snug">{generalError}</span>
          </div>
        </div>
      )}

      {/* Form */}
      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
        <FormField label="Email Address" htmlFor="email-input" error={errors.email?.message}>
          <Input
            id="email-input"
            type="email"
            placeholder="e.g. rahul.sharma@example.com"
            autoComplete="email"
            leftIcon={<span className="material-symbols-outlined text-[18px]">mail</span>}
            error={errors.email?.message}
            {...register('email')}
          />
        </FormField>

        <FormField label="Password" htmlFor="password-input" error={errors.password?.message}>
          <Input
            id="password-input"
            type={showPassword ? 'text' : 'password'}
            placeholder="••••••••••••"
            autoComplete="current-password"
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
            {...register('password')}
          />
        </FormField>

        <div className="flex items-center justify-between text-xs pt-1">
          <Link
            to="/forgot-password"
            className="text-secondary hover:text-on-secondary-container font-semibold transition-colors"
          >
            Forgot password?
          </Link>
        </div>

        <Button
          type="submit"
          variant="primary"
          size="lg"
          isLoading={isSubmitting}
          className="w-full mt-2 font-bold"
        >
          Sign In
        </Button>
      </form>

      {/* Dedicated Role Entry Links */}
      <div className="flex flex-col gap-2 pt-3 border-t border-surface-container-high text-xs text-on-surface-variant">
        <div className="flex items-center justify-between">
          <span>New patient?</span>
          <Link to="/sign-up" className="text-secondary font-bold hover:underline">
            Create an account
          </Link>
        </div>

        <div className="flex items-center justify-between">
          <span>Doctor?</span>
          <Link to="/join-as-doctor" className="text-secondary font-bold hover:underline">
            Request access
          </Link>
        </div>

        <div className="flex items-center justify-between">
          <span>Clinic team?</span>
          <Link to="/team/sign-in" className="text-secondary font-bold hover:underline">
            Use the clinic team sign in
          </Link>
        </div>
      </div>

      {/* Demo Menu (Only when demoEnabled is true) */}
      {demoEnabled && (
        <div className="pt-2">
          <DemoMenu demoEnabled={demoEnabled} variant="panel" />
        </div>
      )}
    </Card>
  );
}
