import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, getApiError } from '../../lib/api';
import { useDocumentMeta } from '../../lib/seo';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { FormField } from '../../components/ui/FormField';
import { Spinner } from '../../components/ui/Spinner';
import { Icon } from '../../components/ui/Icon';
import type { ApiSuccessResponse } from '../../types';

interface SetupStatusResponse {
  needsSetup: boolean;
}

interface SetupFormValues {
  setupToken: string;
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
}

type SetupErrors = Partial<Record<keyof SetupFormValues, string>>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateSetupForm(values: SetupFormValues): SetupErrors {
  const errors: SetupErrors = {};
  if (!values.setupToken.trim()) {
    errors.setupToken = 'Setup token is required.';
  }
  if (values.name.trim().length < 2) {
    errors.name = 'Full name must be at least 2 characters.';
  }
  if (!EMAIL_PATTERN.test(values.email.trim())) {
    errors.email = 'Please enter a valid email address.';
  }
  const pw = values.password;
  if (pw.length < 8) {
    errors.password = 'Password must be at least 8 characters.';
  } else if (!/[A-Z]/.test(pw) || !/[a-z]/.test(pw) || !/[0-9]/.test(pw) || !/[^A-Za-z0-9]/.test(pw)) {
    errors.password = 'Include uppercase, lowercase, number, and special character.';
  }
  if (values.confirmPassword !== pw) {
    errors.confirmPassword = 'Passwords do not match.';
  }
  return errors;
}

export function SetupPage() {
  useDocumentMeta('First-Time Admin Setup', 'Create the initial clinic administrator account.');

  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [values, setValues] = useState<SetupFormValues>({
    setupToken: '',
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [errors, setErrors] = useState<SetupErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [completed, setCompleted] = useState(false);

  const { data: statusData, isLoading: isStatusLoading } = useQuery({
    queryKey: ['setup-status'],
    queryFn: async () => {
      const res = await api.get<ApiSuccessResponse<SetupStatusResponse>>('/setup/status');
      return res.data.data;
    },
    retry: false,
  });

  const setupMutation = useMutation({
    mutationFn: async () => {
      return api.post('/setup/admin', {
        setupToken: values.setupToken.trim(),
        name: values.name.trim(),
        email: values.email.trim(),
        password: values.password,
      });
    },
    onSuccess: () => {
      setCompleted(true);
      queryClient.setQueryData(['setup-status'], { needsSetup: false });
      navigate('/team/sign-in', {
        replace: true,
        state: {
          setupSuccess: 'First administrator account created. Please sign in.',
        },
      });
    },
    onError: (err) => {
      const apiErr = getApiError(err);
      if (apiErr.fields) {
        setErrors(apiErr.fields as SetupErrors);
      }
      setFormError(apiErr.message || 'Could not complete administrator setup.');
    },
  });

  if (isStatusLoading) {
    return (
      <Card variant="elevated" padding="lg" className="w-full flex items-center justify-center min-h-[240px]">
        <Spinner size="lg" color="primary" />
      </Card>
    );
  }

  if (!completed && !statusData?.needsSetup) {
    return <Navigate to="/team/sign-in" replace />;
  }

  const setField = (key: keyof SetupFormValues) => (val: string) => {
    setValues((prev) => ({ ...prev, [key]: val }));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const nextErrors = validateSetupForm(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length === 0) {
      setupMutation.mutate();
    }
  };

  return (
    <Card variant="elevated" padding="lg" className="w-full flex flex-col gap-6">
      <div className="flex flex-col items-center text-center gap-2">
        <div className="w-12 h-12 rounded-2xl bg-primary-container text-on-primary flex items-center justify-center shadow-xs">
          <Icon name="admin_panel_settings" size="lg" className="text-secondary-fixed" />
        </div>
        <h1 className="font-headline text-2xl font-bold text-on-surface tracking-tight">
          First-Time Admin Setup
        </h1>
        <p className="text-xs sm:text-sm text-on-surface-variant max-w-sm">
          Create the initial administrator account. This setup page disappears permanently after the first admin is created.
        </p>
      </div>

      {formError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 p-3.5 rounded-xl bg-error-container/30 border border-error/20 text-on-error-container text-xs"
        >
          <Icon name="error" size="sm" className="text-error shrink-0 mt-0.5" />
          <span>{formError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <FormField label="Setup Token" htmlFor="setup-token" required error={errors.setupToken}>
          <Input
            id="setup-token"
            type="password"
            autoComplete="off"
            placeholder="Paste your SETUP_TOKEN"
            leftIcon={<Icon name="key" size="sm" />}
            value={values.setupToken}
            onChange={(e) => setField('setupToken')(e.target.value)}
            error={errors.setupToken}
          />
        </FormField>

        <FormField label="Full Name" htmlFor="setup-name" required error={errors.name}>
          <Input
            id="setup-name"
            type="text"
            placeholder="e.g. Clinic Administrator"
            leftIcon={<Icon name="person" size="sm" />}
            value={values.name}
            onChange={(e) => setField('name')(e.target.value)}
            error={errors.name}
          />
        </FormField>

        <FormField label="Email Address" htmlFor="setup-email" required error={errors.email}>
          <Input
            id="setup-email"
            type="email"
            placeholder="e.g. admin@clinic.example"
            leftIcon={<Icon name="mail" size="sm" />}
            value={values.email}
            onChange={(e) => setField('email')(e.target.value)}
            error={errors.email}
          />
        </FormField>

        <FormField label="Password" htmlFor="setup-password" required error={errors.password}>
          <Input
            id="setup-password"
            type={showPassword ? 'text' : 'password'}
            placeholder="Minimum 8 characters with symbol"
            leftIcon={<Icon name="lock" size="sm" />}
            rightIcon={
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="text-on-surface-variant hover:text-on-surface p-1 focus:outline-none"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                <Icon name={showPassword ? 'visibility_off' : 'visibility'} size="sm" />
              </button>
            }
            value={values.password}
            onChange={(e) => setField('password')(e.target.value)}
            error={errors.password}
          />
        </FormField>

        <FormField label="Confirm Password" htmlFor="setup-confirm-password" required error={errors.confirmPassword}>
          <Input
            id="setup-confirm-password"
            type={showConfirmPassword ? 'text' : 'password'}
            placeholder="Re-enter password"
            leftIcon={<Icon name="lock" size="sm" />}
            rightIcon={
              <button
                type="button"
                onClick={() => setShowConfirmPassword((v) => !v)}
                className="text-on-surface-variant hover:text-on-surface p-1 focus:outline-none"
                aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
              >
                <Icon name={showConfirmPassword ? 'visibility_off' : 'visibility'} size="sm" />
              </button>
            }
            value={values.confirmPassword}
            onChange={(e) => setField('confirmPassword')(e.target.value)}
            error={errors.confirmPassword}
          />
        </FormField>

        <Button
          type="submit"
          variant="primary"
          size="lg"
          isLoading={setupMutation.isPending}
          className="w-full mt-2 font-bold"
        >
          Create First Admin
        </Button>
      </form>
    </Card>
  );
}
