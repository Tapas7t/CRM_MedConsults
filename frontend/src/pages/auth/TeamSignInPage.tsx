import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth, getDefaultRouteForRole } from '../../auth/AuthContext';
import { api } from '../../lib/api';
import { usePublicSettings } from '../../lib/usePublicSettings';
import { usePublicConfig } from '../../lib/usePublicConfig';
import { useDocumentMeta } from '../../lib/seo';
import { DemoMenu } from '../../components/DemoMenu';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { FormField } from '../../components/ui/FormField';
import { Card } from '../../components/ui/Card';

const teamSignInSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

type TeamSignInFormData = z.infer<typeof teamSignInSchema>;

export function TeamSignInPage() {
  useDocumentMeta(
    'Clinic Team Sign In',
    'Administrative and reception staff gateway for MedConsults Clinic.'
  );

  const { login } = useAuth();
  const { data: settings } = usePublicSettings();
  const { data: publicConfig } = usePublicConfig();
  const { data: setupStatus } = useQuery({
    queryKey: ['setup-status'],
    queryFn: async () => {
      const res = await api.get<{ success: boolean; data: { needsSetup: boolean } }>('/setup/status');
      return res.data.data;
    },
    staleTime: 30_000,
    retry: false,
  });
  const navigate = useNavigate();
  const location = useLocation();
  const setupSuccess = (location.state as { setupSuccess?: string } | null)?.setupSuccess;

  const [showPassword, setShowPassword] = useState(false);
  const [generalError, setGeneralError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<TeamSignInFormData>({
    resolver: zodResolver(teamSignInSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  const onSubmit = async (data: TeamSignInFormData) => {
    setGeneralError(null);
    try {
      const user = await login(data.email, data.password);

      // Even if a patient or doctor signs in here, redirect to their role home normally
      const target =
        (location.state as { from?: { pathname: string } })?.from?.pathname ||
        getDefaultRouteForRole(user.role);
      navigate(target, { replace: true });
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
        <div className="w-12 h-12 rounded-2xl bg-primary-container text-on-primary flex items-center justify-center shadow-xs">
          <span className="material-symbols-outlined text-2xl text-secondary-fixed">
            admin_panel_settings
          </span>
        </div>
        <div className="flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-surface-container-low text-primary text-xs font-semibold uppercase tracking-wider">
          <span className="w-1.5 h-1.5 rounded-full bg-secondary" />
          Internal Staff &amp; Operations
        </div>
        <h1 className="font-headline text-2xl font-bold text-on-surface tracking-tight mt-1">
          Clinic Team Sign In
        </h1>
        <p className="text-xs sm:text-sm text-on-surface-variant max-w-sm">
          Access the reception CRM, queue management, or administrative console.
        </p>
      </div>

      {/* Notice that staff accounts are provisioned */}
      <div className="p-3.5 rounded-xl bg-surface-container-low border border-outline-variant/30 text-xs text-on-surface-variant leading-relaxed">
        <div className="flex items-center gap-1.5 font-bold text-on-surface mb-0.5">
          <span className="material-symbols-outlined text-secondary text-base">info</span>
          <span>Staff Account Provisioning</span>
        </div>
        Staff and administrator accounts are created directly by a clinic administrator. There is no public registration for clinic team roles.
      </div>

      {/* Setup Success Alert */}
      {setupSuccess && (
        <div
          role="status"
          className="flex items-start gap-2.5 p-3.5 rounded-xl bg-secondary-container/40 border border-secondary/30 text-on-secondary-container text-xs"
        >
          <span>{setupSuccess}</span>
        </div>
      )}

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
        <FormField label="Work Email Address" htmlFor="team-email-input" error={errors.email?.message}>
          <Input
            id="team-email-input"
            type="email"
            placeholder="e.g. staff@medconsults.example"
            autoComplete="email"
            leftIcon={<span className="material-symbols-outlined text-[18px]">badge</span>}
            error={errors.email?.message}
            {...register('email')}
          />
        </FormField>

        <FormField label="Password" htmlFor="team-password-input" error={errors.password?.message}>
          <Input
            id="team-password-input"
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
          <Link
            to="/sign-in"
            className="text-on-surface-variant hover:text-on-surface transition-colors"
          >
            Patient login
          </Link>
        </div>

        {setupStatus?.needsSetup && (
          <div className="text-center pt-1">
            <Link
              to="/setup"
              className="text-xs font-semibold text-primary hover:underline"
            >
              First-time setup
            </Link>
          </div>
        )}

        <Button
          type="submit"
          variant="primary"
          size="lg"
          isLoading={isSubmitting}
          className="w-full mt-2 font-bold"
        >
          Sign In as Team Member
        </Button>
      </form>

      {/* Demo Menu (Only when demoEnabled is true) */}
      {demoEnabled && (
        <div className="pt-2 border-t border-surface-container-high">
          <DemoMenu demoEnabled={demoEnabled} variant="panel" />
        </div>
      )}
    </Card>
  );
}
