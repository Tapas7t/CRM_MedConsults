import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { SignInPage } from '../SignInPage';
import * as AuthContextModule from '../../../auth/AuthContext';

describe('SignInPage', () => {
  const mockLogin = vi.fn();

  beforeEach(() => {
    vi.restoreAllMocks();
    mockLogin.mockReset();
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: null,
      doctorProfile: null,
      isAuthenticated: false,
      isLoading: false,
      login: mockLogin,
      logout: vi.fn(),
      refreshUser: vi.fn(),
      setUser: vi.fn(),
    });
  });

  it('renders sign in form elements properly', () => {
    render(
      <MemoryRouter>
        <SignInPage />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: /Welcome back/i })).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/rahul.sharma@example.com/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/••••••••••••/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Sign In to Portal/i })).toBeInTheDocument();
  });

  it('shows validation error when email is invalid', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <SignInPage />
      </MemoryRouter>
    );

    const emailInput = screen.getByPlaceholderText(/rahul.sharma@example.com/i);
    await user.type(emailInput, 'invalid-email');
    await user.click(screen.getByRole('button', { name: /Sign In to Portal/i }));

    expect(await screen.findByText(/Please enter a valid email address/i)).toBeInTheDocument();
    expect(mockLogin).not.toHaveBeenCalled();
  });

  it('displays friendly message when account is locked (423)', async () => {
    const user = userEvent.setup();
    mockLogin.mockRejectedValue({
      code: 'ACCOUNT_LOCKED',
      message: 'Account is locked. Please try again after 15 minutes.',
    });

    render(
      <MemoryRouter>
        <SignInPage />
      </MemoryRouter>
    );

    await user.type(screen.getByPlaceholderText(/rahul.sharma@example.com/i), 'locked@example.com');
    await user.type(screen.getByPlaceholderText(/••••••••••••/i), 'SomePassword123!');
    await user.click(screen.getByRole('button', { name: /Sign In to Portal/i }));

    expect(
      await screen.findByText(/Account is locked. Please try again after 15 minutes./i)
    ).toBeInTheDocument();
  });

  it('displays rate limit friendly error on 429', async () => {
    const user = userEvent.setup();
    mockLogin.mockRejectedValue({
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many attempts.',
    });

    render(
      <MemoryRouter>
        <SignInPage />
      </MemoryRouter>
    );

    await user.type(screen.getByPlaceholderText(/rahul.sharma@example.com/i), 'user@example.com');
    await user.type(screen.getByPlaceholderText(/••••••••••••/i), 'Password123!');
    await user.click(screen.getByRole('button', { name: /Sign In to Portal/i }));

    expect(
      await screen.findByText(/Too many attempts. Please wait a moment before trying again./i)
    ).toBeInTheDocument();
  });
});
