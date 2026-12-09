import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link } from 'react-router-dom';
import { api, getApiError } from '../../lib/api';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { FormField } from '../../components/ui/FormField';
import { Card } from '../../components/ui/Card';

const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
});

type ForgotPasswordFormData = z.infer<typeof forgotPasswordSchema>;

export function ForgotPasswordPage() {
  const [submitted, setSubmitted] = useState(false);
  const [generalError, setGeneralError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordFormData>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = async (data: ForgotPasswordFormData) => {
    setGeneralError(null);
    try {
      await api.post('/auth/forgot-password', { email: data.email });
      // Always show generic success to prevent account enumeration
      setSubmitted(true);
    } catch (err: unknown) {
      const apiErr = getApiError(err);
      if (apiErr.code === 'RATE_LIMIT_EXCEEDED') {
        setGeneralError('Too many password reset requests. Please wait a moment before trying again.');
      } else {
        // Generic success anyway to never reveal account existence
        setSubmitted(true);
      }
    }
  };

  return (
    <Card variant="elevated" padding="lg" className="w-full flex flex-col gap-6">
      <div className="flex flex-col items-center text-center gap-2">
        <div className="w-12 h-12 rounded-2xl bg-secondary-container/40 flex items-center justify-center shadow-xs">
          <span className="material-symbols-outlined text-secondary text-2xl">
            lock_reset
          </span>
        </div>
        <h1 className="font-headline text-2xl font-bold text-on-surface tracking-tight mt-1">
          Reset Your Password
        </h1>
        <p className="text-sm text-on-surface-variant max-w-sm">
          Enter your registered email address and we will dispatch a password reset link.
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
            <span className="material-symbols-outlined text-[28px]">mark_email_read</span>
          </div>
          <p className="text-sm text-on-surface-variant leading-relaxed">
            If an account is associated with this email, a password reset link has been dispatched. Please check your inbox and spam folder.
          </p>
          <Link to="/sign-in" className="w-full mt-2">
            <Button variant="outline" size="md" className="w-full">
              Return to Sign In
            </Button>
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
          <FormField label="Email Address" htmlFor="forgot-email" error={errors.email?.message}>
            <Input
              id="forgot-email"
              type="email"
              placeholder="e.g. rahul.sharma@example.com"
              leftIcon={<span className="material-symbols-outlined text-[18px]">mail</span>}
              error={errors.email?.message}
              {...register('email')}
            />
          </FormField>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            isLoading={isSubmitting}
            className="w-full mt-2"
          >
            Send Password Reset Link
          </Button>

          <div className="text-center text-xs text-on-surface-variant pt-2 border-t border-surface-container-high">
            <Link to="/sign-in" className="text-secondary font-semibold hover:underline">
              Back to Sign In
            </Link>
          </div>
        </form>
      )}
    </Card>
  );
}
