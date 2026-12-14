import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, act, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AxiosError } from 'axios';
import { CheckEmailPage } from '../CheckEmailPage';
import { api } from '../../../lib/api';

describe('CheckEmailPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders initial email, disabled resend countdown timer (60s), and cooldown message', () => {
    render(
      <MemoryRouter initialEntries={[{ pathname: '/check-email', state: { email: 'patient@example.com' } }]}>
        <CheckEmailPage />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: /Check Your Email/i })).toBeInTheDocument();
    expect(screen.getByText('patient@example.com')).toBeInTheDocument();
    expect(screen.getByText(/24 hours/i)).toBeInTheDocument();

    const resendBtn = screen.getByRole('button', { name: /Resend verification link/i });
    expect(resendBtn).toBeDisabled();
    expect(resendBtn).toHaveTextContent(/60s/i);
    expect(screen.getByText(/Please wait 60 seconds/i)).toBeInTheDocument();
  });

  it('activates the resend button after countdown elapses, sends one request, and shows success', async () => {
    vi.useFakeTimers();

    const postSpy = vi.spyOn(api, 'post').mockResolvedValue({
      data: { success: true, data: { message: 'Verification link resent' } },
    });

    render(
      <MemoryRouter initialEntries={[{ pathname: '/check-email', state: { email: 'patient@example.com' } }]}>
        <CheckEmailPage />
      </MemoryRouter>
    );

    act(() => {
      vi.advanceTimersByTime(61000);
    });

    const activeResendBtn = screen.getByRole('button', { name: /Resend Verification Email/i });
    expect(activeResendBtn).not.toBeDisabled();

    await act(async () => {
      fireEvent.click(activeResendBtn);
    });

    expect(postSpy).toHaveBeenCalledTimes(1);
    expect(postSpy).toHaveBeenCalledWith('/auth/resend-verification', {
      email: 'patient@example.com',
    });
    expect(screen.getByRole('alert')).toHaveTextContent('Verification email sent');
  });

  it('uses edited email directly without separate save and blocks empty/invalid email', async () => {
    const postSpy = vi.spyOn(api, 'post').mockResolvedValue({
      data: { success: true, data: { message: 'ok' } },
    });

    render(
      <MemoryRouter initialEntries={[{ pathname: '/check-email' }]}>
        <CheckEmailPage />
      </MemoryRouter>
    );

    const resendBtn = screen.getByRole('button', { name: /Resend Verification Email/i });
    expect(resendBtn).not.toBeDisabled();

    // Empty email shows validation error and does not call API
    await act(async () => {
      fireEvent.click(resendBtn);
    });
    expect(postSpy).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent(/valid email/i);

    // Entering an email and clicking Resend directly sends one request
    fireEvent.change(screen.getByPlaceholderText(/Enter valid email/i), {
      target: { value: 'typed@example.com' },
    });

    await act(async () => {
      fireEvent.click(resendBtn);
    });

    expect(postSpy).toHaveBeenCalledTimes(1);
    expect(postSpy).toHaveBeenCalledWith('/auth/resend-verification', {
      email: 'typed@example.com',
    });
    expect(screen.getByRole('alert')).toHaveTextContent('Verification email sent');
  });

  it('shows clear network/CORS error and never shows success on failure or non-success response', async () => {
    const networkErr = new AxiosError('Network Error', 'ERR_NETWORK');
    const postSpy = vi
      .spyOn(api, 'post')
      .mockRejectedValueOnce(networkErr)
      .mockResolvedValueOnce({ data: { success: false } });

    render(
      <MemoryRouter initialEntries={[{ pathname: '/check-email' }]}>
        <CheckEmailPage />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByPlaceholderText(/Enter valid email/i), {
      target: { value: 'patient@example.com' },
    });

    const resendBtn = screen.getByRole('button', { name: /Resend Verification Email/i });

    await act(async () => {
      fireEvent.click(resendBtn);
    });

    expect(postSpy).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('alert')).toHaveTextContent(/network or CORS error/i);
    expect(screen.queryByText('Verification email sent')).not.toBeInTheDocument();

    // Non-success API payload also never shows success
    await act(async () => {
      fireEvent.click(resendBtn);
    });

    expect(postSpy).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('alert')).toHaveTextContent(/Unable to confirm verification email/i);
    expect(screen.queryByText('Verification email sent')).not.toBeInTheDocument();
  });
});
