import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { StaffDoctorsPage } from '../pages/staff/StaffDoctorsPage';

// Mock API
vi.mock('../lib/api', () => ({
  api: {
    get: vi.fn().mockResolvedValue({
      data: {
        success: true,
        data: {
          doctors: [
            {
              _id: 'doc-1',
              name: 'Dr. Tapas',
              email: 'dr1@gmail.com',
              phone: '+919820100001',
              specialty: 'Cardiology',
              qualifications: ['MBBS', 'MD'],
              registrationNo: 'MMC-DEMO-2010-001',
              experienceYears: 15,
              languages: ['English', 'Hindi'],
              consultationFee: 1200,
              clinicRoom: 'Room 101',
              isOnline: true,
              onDutyToday: true,
              shiftHours: '09:00 - 13:00, 16:00 - 20:00',
            },
            {
              _id: 'doc-2',
              name: 'Dr. Priya Nair',
              email: 'dr2@medconsults.example',
              phone: '+919820100002',
              specialty: 'Dermatology',
              qualifications: ['MBBS', 'MD'],
              registrationNo: 'MMC-DEMO-2014-002',
              experienceYears: 10,
              languages: ['English'],
              consultationFee: 900,
              clinicRoom: 'Room 102',
              isOnline: false,
              onDutyToday: false,
              shiftHours: 'No scheduled shift today',
            },
          ],
          stats: {
            total: 2,
            onlineCount: 1,
            onDutyCount: 1,
            offDutyCount: 1,
          },
        },
      },
    }),
  },
  getApiError: (err: unknown) => (err as { message?: string })?.message || 'Error',
}));

describe('StaffDoctorsPage Component', () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

  const renderComponent = () =>
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <StaffDoctorsPage />
        </MemoryRouter>
      </QueryClientProvider>
    );

  it('renders page header, interactive stat cards, and doctor cards in board view without removed buttons', async () => {
    renderComponent();

    // Verify Page Header
    expect(await screen.findByRole('heading', { name: /doctors/i })).toBeInTheDocument();
    expect(screen.getByText(/onboarded specialists, live clinical status/i)).toBeInTheDocument();

    // Verify Interactive Metric values
    expect(await screen.findByText('Total Specialists')).toBeInTheDocument();
    expect(screen.getByText('Online Now')).toBeInTheDocument();

    // Verify Dr. Tapas Card
    expect(await screen.findByText('Dr. Tapas')).toBeInTheDocument();
    expect(screen.getAllByText('Cardiology').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('+919820100001')).toBeInTheDocument();
    expect(screen.getByText('dr1@gmail.com')).toBeInTheDocument();
    expect(screen.getByText('Room 101')).toBeInTheDocument();
    expect(screen.getAllByText('Online').length).toBeGreaterThanOrEqual(1);

    // Verify Dr. Priya Card
    expect(screen.getByText('Dr. Priya Nair')).toBeInTheDocument();
    expect(screen.getAllByText('Dermatology').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Offline').length).toBeGreaterThanOrEqual(1);

    // Confirm that the old action buttons are removed from doctor cards
    expect(screen.queryByRole('button', { name: /book walk-in/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /appointments/i })).not.toBeInTheDocument();
  });

  it('toggles between board view and list view with clinical table', async () => {
    renderComponent();

    // Wait for initial data
    expect(await screen.findByText('Dr. Tapas')).toBeInTheDocument();

    // Board button is active by default
    const boardBtn = screen.getByRole('button', { name: /^board$/i });
    const listBtn = screen.getByRole('button', { name: /^list$/i });
    expect(boardBtn).toHaveAttribute('aria-pressed', 'true');
    expect(listBtn).toHaveAttribute('aria-pressed', 'false');

    // Switch to List View
    fireEvent.click(listBtn);
    expect(listBtn).toHaveAttribute('aria-pressed', 'true');
    expect(boardBtn).toHaveAttribute('aria-pressed', 'false');

    // Table headers should now be in the document
    expect(screen.getByRole('columnheader', { name: /clinician/i })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /specialty/i })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /status/i })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /phone/i })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /email/i })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /room/i })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /standard fee/i })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /today's shift/i })).toBeInTheDocument();
  });
});
