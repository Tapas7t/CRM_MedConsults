import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { JoinAsDoctorPage } from '../JoinAsDoctorPage';
import { api } from '../../../lib/api';

vi.mock('../../../lib/api', () => ({
  api: {
    post: vi.fn(),
  },
  getApiError: (err: unknown) => err,
}));

describe('JoinAsDoctorPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders registration form with all required doctor credential fields', () => {
    render(
      <MemoryRouter>
        <JoinAsDoctorPage />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: /Join the Specialist Panel/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/Full Name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Email Address/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Phone Number/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^Password/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Specialty/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Registration No\./i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Qualifications/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Languages Spoken/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Experience \(Years\)/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Consultation Fee/i)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Submit Doctor Application/i })
    ).toBeInTheDocument();
  });

  it('validates mandatory fields and prevents submission when empty', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <JoinAsDoctorPage />
      </MemoryRouter>
    );

    // Click submit with empty name
    await user.click(screen.getByRole('button', { name: /Submit Doctor Application/i }));

    expect(await screen.findByText(/Full name is required/i)).toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('successfully submits doctor application and displays pending confirmation', async () => {
    const user = userEvent.setup();
    vi.mocked(api.post).mockResolvedValueOnce({
      data: {
        success: true,
        data: { message: 'Doctor created in pending state' },
      },
    } as never);

    render(
      <MemoryRouter>
        <JoinAsDoctorPage />
      </MemoryRouter>
    );

    await user.type(screen.getByLabelText(/Full Name/i), 'Dr. Ananya Rao');
    await user.type(screen.getByLabelText(/Email Address/i), 'dr.ananya@example.com');
    await user.type(screen.getByLabelText(/Phone Number/i), '+919820199999');
    await user.type(screen.getByLabelText(/^Password/i), 'DoctorPass123!');
    await user.type(screen.getByLabelText(/Registration No\./i), 'MMC-2015-8849');

    await user.click(screen.getByRole('button', { name: /Submit Doctor Application/i }));

    expect(api.post).toHaveBeenCalledWith('/auth/register-doctor', expect.objectContaining({
      name: 'Dr. Ananya Rao',
      email: 'dr.ananya@example.com',
      registrationNo: 'MMC-2015-8849',
    }));

    // Verify pending confirmation view
    expect(
      await screen.findByRole('heading', { name: /Doctor Profile Under Review/i })
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Application Received • Pending Review/i)
    ).toBeInTheDocument();
  });
});
