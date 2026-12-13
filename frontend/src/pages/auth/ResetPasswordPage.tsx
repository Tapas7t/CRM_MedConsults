import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useSearchParams, useLocation, Link } from 'react-router-dom';
import { api, getApiError } from '../../lib/api';
import { useDocumentMeta } from '../../lib/seo';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { FormField } from '../../components/ui/FormField';
import { Card } from '../../components/ui/Card';

const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
      .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
      .regex(/[0-9]/, 'Password must contain at least one number'),
    confirmPassword: z.string().min(1, 'Please confirm your password'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type ResetPasswordFormData = z.infer<typeof resetPasswordSchema>;

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const token = searchParams.get('token');
  const isSetPassword = location.pathname.includes('set-password');

  useDocumentMeta(
    isSetPassword ? 'Set Your Password' : 'Reset Password',
    isSetPassword
      ? 'Set your password to activate your MedConsults staff or clinician portal account.'
      : 'Set a new password for your MedConsults account.'
  );

  const [submitted, setSubmitted] = useState(false);
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordFormData>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: '', confirmPassword: '' },
  });

  const onSubmit = async (data: ResetPasswordFormData) => {
    if (!token) {
      setGeneralError('Missing password reset token. Please use the link sent to your email.');
      return;
    }

    setGeneralError(null);
    try {
      await api.post('/auth/reset-password', {
        token,
        password: data.password,
      });

      // Strip token from history
      if (typeof window !== 'undefined' && window.history?.replaceState) {
        window.history.replaceState({}, '', window.location.pathname);
      }

      setSubmitted(true);
    } catch (err: unknown) {
      const apiErr = getApiError(err);
      setGeneralError(apiErr.message || 'Password reset link is invalid or has expired.');
    }
  };

  if (!token && !submitted) {
    return (
      <Card variant="elevated" padding="lg" className="w-full flex flex-col items-center text-center gap-4">
        <div className="w-12 h-12 rounded-2xl bg-error-container/30 text-error flex items-center justify-center">
          <span className="material-symbols-outlined text-2xl">error</span>
        </div>
        <h1 className="font-headline text-xl font-bold text-on-surface">
          Invalid Reset Link
        </h1>
        <p className="text-xs text-on-surface-variant max-w-xs">
          No reset token was provided in the URL. Please request a new link from the forgot password page.
        </p>
        <Link to="/forgot-password" className="w-full mt-2">
          <Button variant="primary" size="md" className="w-full">
            Request Password Reset
          </Button>
        </Link>
      </Card>
    );
  }

  return (
    <Card variant="elevated" padding="lg" className="w-full flex flex-col gap-6">
      <div className="flex flex-col items-center text-center gap-2">
        <div className="w-12 h-12 rounded-2xl bg-secondary-container/40 flex items-center justify-center shadow-xs">
          <span className="material-symbols-outlined text-secondary text-2xl">
            password
          </span>
        </div>
        <h1 className="font-headline text-2xl font-bold text-on-surface tracking-tight mt-1">
          {isSetPassword ? 'Set Your Password' : 'Set New Password'}
        </h1>
        <p className="text-sm text-on-surface-variant max-w-sm">
          {isSetPassword
            ? 'Welcome to the clinic team. Please create your secure password below to activate your account.'
            : 'Please enter your new strong password below.'}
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

      {submitted ? (
        <div className="flex flex-col items-center text-center py-4 gap-4 animate-fadeIn">
          <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <span className="material-symbols-outlined text-[28px]">check_circle</span>
          </div>
          <h2 className="text-lg font-bold text-on-surface">
            {isSetPassword ? 'Password Set Successfully' : 'Password Updated'}
          </h2>
          <p className="text-xs text-on-surface-variant leading-relaxed">
            {isSetPassword
              ? 'Your account password has been established. You may now sign in to your clinic portal.'
              : 'Your password has been reset successfully. You may now sign in using your new credentials.'}
          </p>
          <Link to="/sign-in" className="w-full mt-2">
            <Button variant="primary" size="lg" className="w-full">
              Proceed to Sign In
            </Button>
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
          <FormField label="New Password" htmlFor="reset-password" error={errors.password?.message}>
            <Input
              id="reset-password"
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
              {...register('password')}
            />
          </FormField>

          <FormField
            label="Confirm Password"
            htmlFor="reset-confirm"
            error={errors.confirmPassword?.message}
          >
            <Input
              id="reset-confirm"
              type={showPassword ? 'text' : 'password'}
              placeholder="Repeat your new password"
              leftIcon={<span className="material-symbols-outlined text-[18px]">lock_clock</span>}
              error={errors.confirmPassword?.message}
              {...register('confirmPassword')}
            />
          </FormField>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            isLoading={isSubmitting}
            className="w-full mt-2"
          >
            Save New Password
          </Button>

          <div className="text-center text-xs text-on-surface-variant pt-2 border-t border-surface-container-high">
            <Link to="/sign-in" className="text-secondary font-semibold hover:underline">
              Cancel and Return to Sign In
            </Link>
          </div>
        </form>
      )}
    </Card>
  );
}
