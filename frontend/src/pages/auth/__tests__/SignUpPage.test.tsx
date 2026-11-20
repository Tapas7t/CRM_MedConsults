import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { SignUpPage } from '../SignUpPage';
import { api } from '../../../lib/api';

describe('SignUpPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders form inputs and value tag bar', () => {
    render(
      <MemoryRouter>
        <SignUpPage />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: /Join MedConsults/i })).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Rahul Sharma/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/name@example.com/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/98201 12345/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/At least 8 characters/i)).toBeInTheDocument();
    expect(screen.getByText(/Pay at Clinic/i)).toBeInTheDocument();
    expect(screen.getByText(/Live Queue/i)).toBeInTheDocument();
  });

  it('validates required fields and minimum lengths', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <SignUpPage />
      </MemoryRouter>
    );

    await user.click(screen.getByRole('button', { name: /Create Patient Account/i }));

    expect(await screen.findByText(/Full name must be at least 2 characters/i)).toBeInTheDocument();
    expect(await screen.findByText(/Please enter a valid email address/i)).toBeInTheDocument();
    expect(await screen.findByText(/Please enter a valid 10-digit Indian mobile number/i)).toBeInTheDocument();
    expect(await screen.findByText(/Password must be at least 8 characters/i)).toBeInTheDocument();
  });

  it('evaluates and displays password strength dynamically', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <SignUpPage />
      </MemoryRouter>
    );

    const passwordInput = screen.getByPlaceholderText(/At least 8 characters/i);
    await user.type(passwordInput, 'abc');
    expect(screen.getByText(/Weak/i)).toBeInTheDocument();

    await user.clear(passwordInput);
    await user.type(passwordInput, 'ValidPassword123!');
    expect(screen.getByText(/Strong/i)).toBeInTheDocument();
  });

  it('displays conflict message when email is already registered (409)', async () => {
    const user = userEvent.setup();
    vi.spyOn(api, 'post').mockRejectedValue({
      isAxiosError: true,
      response: {
        status: 409,
        data: {
          success: false,
          error: {
            code: 'CONFLICT',
            message: 'Email already exists',
          },
        },
      },
    });

    render(
      <MemoryRouter>
        <SignUpPage />
      </MemoryRouter>
    );

    await user.type(screen.getByPlaceholderText(/Rahul Sharma/i), 'Existing User');
    await user.type(screen.getByPlaceholderText(/name@example.com/i), 'existing@example.com');
    await user.type(screen.getByPlaceholderText(/98201 12345/i), '9820112345');
    await user.type(screen.getByPlaceholderText(/At least 8 characters/i), 'SecurePass123!');

    await user.click(screen.getByRole('button', { name: /Create Patient Account/i }));

    expect(
      await screen.findByText(/An account with this email address already exists/i)
    ).toBeInTheDocument();
  });
});
