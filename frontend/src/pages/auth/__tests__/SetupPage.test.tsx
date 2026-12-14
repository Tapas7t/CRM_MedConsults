import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SetupPage } from '../SetupPage';
import { TeamSignInPage } from '../TeamSignInPage';
import { api } from '../../../lib/api';
import * as AuthContextModule from '../../../auth/AuthContext';
import * as PublicSettingsModule from '../../../lib/usePublicSettings';
import * as PublicConfigModule from '../../../lib/usePublicConfig';

describe('First-Time Admin Setup (/setup)', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.restoreAllMocks();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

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
    vi.spyOn(PublicSettingsModule, 'usePublicSettings').mockReturnValue({
      data: { demoEnabled: false },
      isLoading: false,
      isError: false,
    } as never);
    vi.spyOn(PublicConfigModule, 'usePublicConfig').mockReturnValue({
      data: { demoMode: false },
      isLoading: false,
      isError: false,
    } as never);
  });

  it('redirects to /team/sign-in when needsSetup is false and hides First-time setup link', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({ data: { success: true, data: { needsSetup: false } } });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/setup']}>
          <Routes>
            <Route path="/setup" element={<SetupPage />} />
            <Route path="/team/sign-in" element={<TeamSignInPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(await screen.findByText('Clinic Team Sign In')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /First-time setup/i })).toBeNull();
  });

  it('validates form fields and completes setup, redirecting to /team/sign-in with success message', async () => {
    const user = userEvent.setup();
    vi.spyOn(api, 'get').mockResolvedValue({ data: { success: true, data: { needsSetup: true } } });
    const postSpy = vi.spyOn(api, 'post').mockResolvedValue({
      data: { success: true, data: { user: { _id: 'a1', role: 'admin' } } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/team/sign-in']}>
          <Routes>
            <Route path="/setup" element={<SetupPage />} />
            <Route path="/team/sign-in" element={<TeamSignInPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    );

    // First-time setup link visible on TeamSignInPage when needsSetup is true
    const setupLink = await screen.findByRole('link', { name: /First-time setup/i });
    await user.click(setupLink);

    expect(await screen.findByText('First-Time Admin Setup')).toBeInTheDocument();

    // Validation errors on empty submit
    await user.click(screen.getByRole('button', { name: 'Create First Admin' }));
    expect(screen.getByText('Setup token is required.')).toBeInTheDocument();
    expect(postSpy).not.toHaveBeenCalled();

    // Fill valid form
    await user.type(screen.getByLabelText(/Setup Token/i), 'setup_token_valid_32_characters_long');
    await user.type(screen.getByLabelText(/Full Name/i), 'Clinic Admin');
    await user.type(screen.getByLabelText(/Email Address/i), 'admin@clinic.example');
    await user.type(screen.getByPlaceholderText('Minimum 8 characters with symbol'), 'StrongPass123!');
    await user.type(screen.getByPlaceholderText('Re-enter password'), 'StrongPass123!');
    await user.click(screen.getByRole('button', { name: 'Create First Admin' }));

    await waitFor(() => expect(postSpy).toHaveBeenCalledWith('/setup/admin', {
      setupToken: 'setup_token_valid_32_characters_long',
      name: 'Clinic Admin',
      email: 'admin@clinic.example',
      password: 'StrongPass123!',
    }));

    expect(await screen.findByText(/First administrator account created/i)).toBeInTheDocument();
  });
});
