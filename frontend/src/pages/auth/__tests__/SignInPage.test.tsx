import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SignInPage } from '../SignInPage';
import { ToastProvider } from '../../../components/ui/Toast';
import * as AuthContextModule from '../../../auth/AuthContext';
import * as PublicSettingsModule from '../../../lib/usePublicSettings';

describe('SignInPage', () => {
  const mockLogin = vi.fn();
  const mockDemoLogin = vi.fn();
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.restoreAllMocks();
    mockLogin.mockReset();
    mockDemoLogin.mockReset();

    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: null,
      doctorProfile: null,
      isAuthenticated: false,
      isLoading: false,
      login: mockLogin,
      demoLogin: mockDemoLogin,
      logout: vi.fn(),
      refreshUser: vi.fn(),
      setUser: vi.fn(),
    });

    vi.spyOn(PublicSettingsModule, 'usePublicSettings').mockReturnValue({
      data: {
        clinicName: 'MedConsults Clinic',
        address: '14 Turner Road, Bandra West, Mumbai 400050',
        phone: '+91 98201 22334',
        workingHours: 'Mon-Sat: 08:00 - 20:00',
        demoEnabled: false,
      },
      isLoading: false,
      isError: false,
    } as never);
  });

  const renderWithProviders = (ui: React.ReactElement) => {
    return render(
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <MemoryRouter>{ui}</MemoryRouter>
        </ToastProvider>
      </QueryClientProvider>
    );
  };

  it('renders sign in form elements and role entry links properly', () => {
    renderWithProviders(<SignInPage />);

    expect(screen.getByRole('heading', { name: /Sign In to MedConsults/i })).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/rahul.sharma@example.com/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/••••••••••••/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Sign In$/i })).toBeInTheDocument();

    // Verify role entry links
    expect(screen.getByRole('link', { name: /Create an account/i })).toHaveAttribute(
      'href',
      '/sign-up'
    );
    expect(screen.getByRole('link', { name: /Request access/i })).toHaveAttribute(
      'href',
      '/join-as-doctor'
    );
    expect(screen.getByRole('link', { name: /Use the clinic team sign in/i })).toHaveAttribute(
      'href',
      '/team/sign-in'
    );
  });

  it('shows validation error when email is invalid', async () => {
    const user = userEvent.setup();
    renderWithProviders(<SignInPage />);

    const emailInput = screen.getByPlaceholderText(/rahul.sharma@example.com/i);
    await user.type(emailInput, 'invalid-email');
    await user.click(screen.getByRole('button', { name: /^Sign In$/i }));

    expect(await screen.findByText(/Please enter a valid email address/i)).toBeInTheDocument();
    expect(mockLogin).not.toHaveBeenCalled();
  });

  it('displays friendly message when account is locked (423)', async () => {
    const user = userEvent.setup();
    mockLogin.mockRejectedValue({
      code: 'ACCOUNT_LOCKED',
      message: 'Account is locked. Please try again after 15 minutes.',
    });

    renderWithProviders(<SignInPage />);

    await user.type(screen.getByPlaceholderText(/rahul.sharma@example.com/i), 'locked@example.com');
    await user.type(screen.getByPlaceholderText(/••••••••••••/i), 'SomePassword123!');
    await user.click(screen.getByRole('button', { name: /^Sign In$/i }));

    expect(
      await screen.findByText(/Account is locked/i)
    ).toBeInTheDocument();
  });

  it('displays rate limit friendly error on 429', async () => {
    const user = userEvent.setup();
    mockLogin.mockRejectedValue({
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many attempts.',
    });

    renderWithProviders(<SignInPage />);

    await user.type(screen.getByPlaceholderText(/rahul.sharma@example.com/i), 'user@example.com');
    await user.type(screen.getByPlaceholderText(/••••••••••••/i), 'Password123!');
    await user.click(screen.getByRole('button', { name: /^Sign In$/i }));

    expect(
      await screen.findByText(/Too many attempts. Please wait a moment before trying again./i)
    ).toBeInTheDocument();
  });

  it('displays friendly message when account is blocked (403)', async () => {
    const user = userEvent.setup();
    mockLogin.mockRejectedValue({
      code: 'FORBIDDEN',
      message: 'User account is blocked.',
    });

    renderWithProviders(<SignInPage />);

    await user.type(screen.getByPlaceholderText(/rahul.sharma@example.com/i), 'blocked@example.com');
    await user.type(screen.getByPlaceholderText(/••••••••••••/i), 'Password123!');
    await user.click(screen.getByRole('button', { name: /^Sign In$/i }));

    expect(
      await screen.findByText(/This account has been deactivated. Please contact clinic administration./i)
    ).toBeInTheDocument();
  });

  it('hides demo panel when demoEnabled is false', () => {
    renderWithProviders(<SignInPage />);
    expect(screen.queryByText(/Try a Demo Account/i)).not.toBeInTheDocument();
  });

  it('shows demo panel when demoEnabled is true', () => {
    vi.spyOn(PublicSettingsModule, 'usePublicSettings').mockReturnValue({
      data: {
        clinicName: 'MedConsults Clinic',
        address: '14 Turner Road, Bandra West, Mumbai 400050',
        phone: '+91 98201 22334',
        workingHours: 'Mon-Sat: 08:00 - 20:00',
        demoEnabled: true,
      },
      isLoading: false,
      isError: false,
    } as never);

    renderWithProviders(<SignInPage />);

    expect(screen.getByText(/Try a Demo Account/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Doctor/i })).toBeInTheDocument();
  });
});
