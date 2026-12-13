import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DemoMenu } from '../DemoMenu';
import { PortalLayout } from '../../layouts/PortalLayout';
import { ToastProvider } from '../ui/Toast';
import * as AuthContextModule from '../../auth/AuthContext';
import * as PublicSettingsModule from '../../lib/usePublicSettings';

describe('Demo Mode UI & Portal Demo Banner', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.restoreAllMocks();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
  });

  it('hides DemoMenu when demoEnabled is false and shows it when true', () => {
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: null,
      doctorProfile: null,
      isAuthenticated: false,
      isLoading: false,
      login: vi.fn(),
      demoLogin: vi.fn(),
      logout: vi.fn(),
      refreshUser: vi.fn(),
      setUser: vi.fn(),
    });

    const { rerender } = render(
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <MemoryRouter>
            <DemoMenu demoEnabled={false} />
          </MemoryRouter>
        </ToastProvider>
      </QueryClientProvider>
    );

    expect(screen.queryByRole('button', { name: /Try a Demo/i })).toBeNull();

    rerender(
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <MemoryRouter>
            <DemoMenu demoEnabled={true} />
          </MemoryRouter>
        </ToastProvider>
      </QueryClientProvider>
    );

    expect(screen.getByRole('button', { name: /Try a Demo/i })).toBeInTheDocument();
  });

  it('signs in with one click from DemoMenu and navigates to the role portal', async () => {
    const user = userEvent.setup();
    const demoLoginMock = vi.fn().mockResolvedValue({
      _id: 'demo-p1',
      name: 'Aarav Sharma',
      email: 'patient@medconsults.example',
      role: 'patient',
      emailVerified: true,
      status: 'active',
      isDemo: true,
    });

    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: null,
      doctorProfile: null,
      isAuthenticated: false,
      isLoading: false,
      login: vi.fn(),
      demoLogin: demoLoginMock,
      logout: vi.fn(),
      refreshUser: vi.fn(),
      setUser: vi.fn(),
    });

    render(
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <MemoryRouter initialEntries={['/sign-in']}>
            <Routes>
              <Route path="/sign-in" element={<DemoMenu demoEnabled={true} variant="panel" />} />
              <Route path="/patient" element={<div>Patient Portal Destination</div>} />
            </Routes>
          </MemoryRouter>
        </ToastProvider>
      </QueryClientProvider>
    );

    await user.click(screen.getByRole('button', { name: /Patient/i }));
    expect(demoLoginMock).toHaveBeenCalledWith('patient');
    expect(await screen.findByText('Patient Portal Destination')).toBeInTheDocument();
  });

  it('renders visible Demo chip and fictional data banner in PortalLayout for demo users', () => {
    vi.spyOn(PublicSettingsModule, 'usePublicSettings').mockReturnValue({
      data: {
        clinicName: 'MedConsults Clinic',
        address: '14 Turner Road, Bandra West',
        phone: '+91 98201 22334',
        workingHours: 'Mon-Sat: 09:00 - 20:00',
        demoEnabled: true,
      },
      isLoading: false,
      isError: false,
    } as never);

    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: {
        _id: 'demo-p1',
        name: 'Aarav Sharma',
        email: 'patient@medconsults.example',
        role: 'patient',
        emailVerified: true,
        status: 'active',
        isDemo: true,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
      doctorProfile: null,
      isAuthenticated: true,
      isLoading: false,
      login: vi.fn(),
      demoLogin: vi.fn(),
      logout: vi.fn(),
      refreshUser: vi.fn(),
      setUser: vi.fn(),
    });

    render(
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <MemoryRouter initialEntries={['/patient']}>
            <Routes>
              <Route element={<PortalLayout />}>
                <Route path="/patient" element={<div>Portal Body</div>} />
              </Route>
            </Routes>
          </MemoryRouter>
        </ToastProvider>
      </QueryClientProvider>
    );

    expect(screen.getByText('Demo')).toBeInTheDocument();
    expect(screen.getByTestId('demo-banner')).toHaveTextContent(/fictional clinic data/i);
  });
});
