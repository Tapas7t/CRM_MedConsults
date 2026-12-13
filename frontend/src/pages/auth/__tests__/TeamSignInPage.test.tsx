import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { TeamSignInPage } from '../TeamSignInPage';
import * as AuthContextModule from '../../../auth/AuthContext';
import * as PublicSettingsModule from '../../../lib/usePublicSettings';

describe('TeamSignInPage', () => {
  const mockLogin = vi.fn();
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.restoreAllMocks();
    mockLogin.mockReset();

    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: null,
      doctorProfile: null,
      isAuthenticated: false,
      isLoading: false,
      login: mockLogin,
      demoLogin: vi.fn(),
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
        <MemoryRouter>{ui}</MemoryRouter>
      </QueryClientProvider>
    );
  };

  it('renders team sign in form and staff notice without public signup links', () => {
    renderWithProviders(<TeamSignInPage />);

    expect(screen.getByRole('heading', { name: /Clinic Team Sign In/i })).toBeInTheDocument();
    expect(
      screen.getByText(/Staff and administrator accounts are created directly by a clinic administrator/i)
    ).toBeInTheDocument();

    expect(screen.getByPlaceholderText(/staff@medconsults.example/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/••••••••••••/i)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Sign In as Team Member/i })
    ).toBeInTheDocument();

    // Verify NO public signup link is present
    expect(screen.queryByRole('link', { name: /Create an account/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Request access/i })).not.toBeInTheDocument();
  });

  it('submits valid team credentials to login', async () => {
    const user = userEvent.setup();
    mockLogin.mockResolvedValue({
      _id: 'user-staff-1',
      name: 'Pooja Sawant',
      email: 'staff@medconsults.example',
      role: 'staff',
      status: 'active',
      emailVerified: true,
    });

    renderWithProviders(<TeamSignInPage />);

    await user.type(screen.getByPlaceholderText(/staff@medconsults.example/i), 'staff@medconsults.example');
    await user.type(screen.getByPlaceholderText(/••••••••••••/i), 'StaffPassword123!');
    await user.click(screen.getByRole('button', { name: /Sign In as Team Member/i }));

    expect(mockLogin).toHaveBeenCalledWith('staff@medconsults.example', 'StaffPassword123!');
  });
});
