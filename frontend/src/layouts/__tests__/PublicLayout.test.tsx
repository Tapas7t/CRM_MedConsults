import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PublicLayout } from '../PublicLayout';
import { ToastProvider } from '../../components/ui/Toast';
import * as AuthContextModule from '../../auth/AuthContext';
import * as PublicSettingsModule from '../../lib/usePublicSettings';

describe('PublicLayout Header & Navigation', () => {
  const mockLogout = vi.fn();
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.restoreAllMocks();
    mockLogout.mockReset();

    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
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

  const renderLayout = (authValue: ReturnType<typeof AuthContextModule.useAuth>) => {
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue(authValue);

    return render(
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <MemoryRouter initialEntries={['/']}>
            <Routes>
              <Route element={<PublicLayout />}>
                <Route path="/" element={<div>Child Content</div>} />
              </Route>
            </Routes>
          </MemoryRouter>
        </ToastProvider>
      </QueryClientProvider>
    );
  };

  it('renders signed-out header with brand, navigation links, and action buttons', () => {
    renderLayout({
      user: null,
      doctorProfile: null,
      isAuthenticated: false,
      isLoading: false,
      login: vi.fn(),
      demoLogin: vi.fn(),
      logout: mockLogout,
      refreshUser: vi.fn(),
      setUser: vi.fn(),
    });

    const header = document.querySelector('header')!;

    // Brand and logo
    expect(within(header).getByText('MedConsults')).toBeInTheDocument();
    expect(within(header).getByText(/BOOK • CONSULT • CARE/i)).toBeInTheDocument();

    // Center links
    expect(within(header).getByRole('link', { name: /^Find Doctors$/i })).toBeInTheDocument();
    expect(within(header).getByRole('link', { name: /^Specialties$/i })).toBeInTheDocument();
    expect(within(header).getByRole('link', { name: /^How it works$/i })).toBeInTheDocument();
    expect(within(header).getByRole('link', { name: /^Contact$/i })).toBeInTheDocument();

    // Verify "Doctor Portal" and "Admin Login" are removed from header navigation
    expect(within(header).queryByRole('link', { name: /^Doctor Portal$/i })).not.toBeInTheDocument();
    expect(within(header).queryByRole('link', { name: /^Admin Login$/i })).not.toBeInTheDocument();

    // Right actions
    expect(within(header).getByRole('link', { name: /^Sign in$/i })).toBeInTheDocument();
    expect(within(header).getByRole('link', { name: /^Book appointment$/i })).toBeInTheDocument();
  });

  it('renders avatar menu when user is signed in and replaces action buttons', async () => {
    const user = userEvent.setup();
    renderLayout({
      user: {
        _id: 'user-1',
        name: 'Aarav Sharma',
        email: 'aarav@example.com',
        role: 'patient',
        emailVerified: true,
        status: 'active',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
      doctorProfile: null,
      isAuthenticated: true,
      isLoading: false,
      login: vi.fn(),
      demoLogin: vi.fn(),
      logout: mockLogout,
      refreshUser: vi.fn(),
      setUser: vi.fn(),
    });

    const header = document.querySelector('header')!;
    // "Sign in" and "Book appointment" should NOT be in the header when signed in
    expect(within(header).queryByRole('link', { name: /^Sign in$/i })).not.toBeInTheDocument();

    // Avatar button shows name and role
    const avatarButton = screen.getByRole('button', { name: /Aarav Sharma/i });
    expect(avatarButton).toBeInTheDocument();
    expect(within(header).getByText(/^patient$/i)).toBeInTheDocument();

    // Open dropdown
    await user.click(avatarButton);

    expect(screen.getByRole('menuitem', { name: /Go to dashboard/i })).toHaveAttribute(
      'href',
      '/patient'
    );
    expect(screen.getByRole('menuitem', { name: /Sign out/i })).toBeInTheDocument();

    // Click sign out
    await user.click(screen.getByRole('menuitem', { name: /Sign out/i }));
    expect(mockLogout).toHaveBeenCalledTimes(1);
  });

  it('shows demo menu button when demoEnabled is true', () => {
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

    renderLayout({
      user: null,
      doctorProfile: null,
      isAuthenticated: false,
      isLoading: false,
      login: vi.fn(),
      demoLogin: vi.fn(),
      logout: mockLogout,
      refreshUser: vi.fn(),
      setUser: vi.fn(),
    });

    expect(screen.getByRole('button', { name: /Try a Demo/i })).toBeInTheDocument();
    expect(screen.getByTestId('demo-banner')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Cookie Notice/i })).toHaveAttribute('href', '/cookies');
  });
});
