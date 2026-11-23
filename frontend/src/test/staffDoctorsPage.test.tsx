import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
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
  getApiError: (err: any) => err?.message || 'Error',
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

  it('renders page header, stat cards, and doctor cards with contact details and online status', async () => {
    renderComponent();

    // Verify Page Header
    expect(await screen.findByRole('heading', { name: /doctors/i })).toBeInTheDocument();
    expect(screen.getByText(/onboarded specialists, live clinical status/i)).toBeInTheDocument();

    // Verify Metric values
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
  });
});
