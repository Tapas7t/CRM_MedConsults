import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { VerifyEmailPage } from '../VerifyEmailPage';
import { api } from '../../../lib/api';

describe('VerifyEmailPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('calls POST /auth/verify-email with the token from URL and removes token with replaceState', async () => {
    const replaceStateSpy = vi.spyOn(window.history, 'replaceState');

    vi.spyOn(api, 'post').mockResolvedValue({
      data: {
        success: true,
        data: {
          user: {
            name: 'Aarav Sharma',
            email: 'aarav@example.com',
            emailVerified: true,
          },
        },
      },
    });

    render(
      <MemoryRouter initialEntries={['/verify-email?token=valid-secret-token-123']}>
        <VerifyEmailPage />
      </MemoryRouter>
    );

    // Verifies API was called with the token
    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/auth/verify-email', {
        token: 'valid-secret-token-123',
      });
    });

    // Verifies token was wiped from the browser URL
    expect(replaceStateSpy).toHaveBeenCalledWith({}, '', '/');

    // Confirms success screen appears
    expect(await screen.findByText(/Account Verified Successfully!/i)).toBeInTheDocument();
    expect(screen.getByText('Aarav Sharma')).toBeInTheDocument();
  });

  it('shows error state when token is missing or expired', async () => {
    vi.spyOn(api, 'post').mockRejectedValue({
      isAxiosError: true,
      response: {
        status: 400,
        data: {
          success: false,
          error: {
            code: 'INVALID_REQUEST',
            message: 'Verification token is invalid or expired',
          },
        },
      },
    });

    render(
      <MemoryRouter initialEntries={['/verify-email?token=expired-token']}>
        <VerifyEmailPage />
      </MemoryRouter>
    );

    expect(
      await screen.findByText(/Verification Link Expired or Invalid/i)
    ).toBeInTheDocument();
  });
});
