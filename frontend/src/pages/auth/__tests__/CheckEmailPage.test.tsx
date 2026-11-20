import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, act, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { CheckEmailPage } from '../CheckEmailPage';
import { api } from '../../../lib/api';

describe('CheckEmailPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders initial email and disabled resend countdown timer (60s)', () => {
    render(
      <MemoryRouter initialEntries={[{ pathname: '/check-email', state: { email: 'patient@example.com' } }]}>
        <CheckEmailPage />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: /Check Your Email/i })).toBeInTheDocument();
    expect(screen.getByText('patient@example.com')).toBeInTheDocument();

    const resendBtn = screen.getByRole('button', { name: /Resend verification link/i });
    expect(resendBtn).toBeDisabled();
    expect(resendBtn).toHaveTextContent(/60s/i);
  });

  it('activates the resend button after countdown timer elapses and calls resend API', async () => {
    vi.useFakeTimers();

    const postSpy = vi.spyOn(api, 'post').mockResolvedValue({
      data: { success: true, data: { message: 'Verification link resent' } },
    });

    render(
      <MemoryRouter initialEntries={[{ pathname: '/check-email', state: { email: 'patient@example.com' } }]}>
        <CheckEmailPage />
      </MemoryRouter>
    );

    // Advance by 61 seconds
    act(() => {
      vi.advanceTimersByTime(61000);
    });

    const activeResendBtn = screen.getByRole('button', { name: /Resend Verification Email/i });
    expect(activeResendBtn).not.toBeDisabled();

    // Click resend button
    await act(async () => {
      fireEvent.click(activeResendBtn);
    });

    expect(postSpy).toHaveBeenCalledWith('/auth/resend-verification', {
      email: 'patient@example.com',
    });
  });
});
