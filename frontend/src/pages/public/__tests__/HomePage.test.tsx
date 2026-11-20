import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { HomePage } from '../HomePage';
import { api } from '../../../lib/api';
import * as PublicSettingsModule from '../../../lib/usePublicSettings';

vi.mock('../../../lib/api', () => ({
  api: {
    get: vi.fn(),
  },
}));

describe('HomePage', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.restoreAllMocks();
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
      },
    });

    vi.spyOn(PublicSettingsModule, 'usePublicSettings').mockReturnValue({
      data: {
        clinicName: 'MedConsults Clinic',
        address: '14 Turner Road, Bandra West, Mumbai 400050',
        phone: '+91 98201 22334',
        workingHours: 'Monday – Saturday: 08:00 AM – 08:00 PM, Sunday: Closed',
        demoEnabled: false,
      },
      isLoading: false,
      isError: false,
    } as any);
  });

  const renderHomePage = () => {
    return render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <HomePage />
        </MemoryRouter>
      </QueryClientProvider>
    );
  };

  it('renders hero headline, exact supporting sentence, and search controls', () => {
    vi.mocked(api.get).mockResolvedValueOnce({
      data: { success: true, data: { doctors: [] } },
    });

    renderHomePage();

    // Verify patient-facing headline (no "CRM")
    const heroHeading = screen.getByRole('heading', { level: 1 });
    expect(heroHeading).toHaveTextContent(/Verified In-Clinic Healthcare/i);
    expect(heroHeading).not.toHaveTextContent(/CRM/i);

    // Exact required supporting sentence
    expect(
      screen.getByText(
        'Book a doctor at our Bandra West clinic, pay at the clinic, and get a digital queue pass'
      )
    ).toBeInTheDocument();

    // Search bar elements
    expect(screen.getByLabelText(/Select medical specialty/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Doctor name or condition/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Find Doctors$/i })).toBeInTheDocument();

    // Action buttons
    const heroSection = document.querySelector('section[aria-labelledby="hero-heading"]') as HTMLElement;
    expect(within(heroSection).getByRole('link', { name: /Find a doctor/i })).toBeInTheDocument();
    expect(within(heroSection).getByRole('link', { name: /Create patient account/i })).toBeInTheDocument();
  });

  it('renders four honest trust strip points without false compliance claims', () => {
    vi.mocked(api.get).mockResolvedValueOnce({
      data: { success: true, data: { doctors: [] } },
    });

    renderHomePage();

    expect(screen.getByRole('heading', { name: /^Pay at the clinic$/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /^Slot locking$/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /^Digital OPD queue pass$/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /^In-clinic care only$/i })).toBeInTheDocument();

    // Assert that prohibited unbuilt claims are NOT present
    expect(screen.queryByText(/HIPAA/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/DISHA/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/ABHA/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Tele-consultation/i)).not.toBeInTheDocument();
  });

  it('renders available doctors with initials avatar, rupee fee, and online badge', async () => {
    const mockDoctors = [
      {
        _id: 'doc-1',
        name: 'Dr. Rajesh Kulkarni',
        specialty: 'Cardiology',
        experienceYears: 15,
        consultationFee: 1200,
        clinicRoom: 'Room 101',
        isOnline: true,
      },
      {
        _id: 'doc-2',
        name: 'Dr. Priya Nair',
        specialty: 'Dermatology',
        experienceYears: 10,
        consultationFee: 900,
        clinicRoom: 'Room 102',
        isOnline: false,
      },
    ];

    vi.mocked(api.get).mockResolvedValueOnce({
      data: { success: true, data: { doctors: mockDoctors } },
    });

    renderHomePage();

    const doctorsSection = document.getElementById('available-doctors') as HTMLElement;
    expect(await within(doctorsSection).findByText('Dr. Rajesh Kulkarni')).toBeInTheDocument();
    expect(within(doctorsSection).getByText('Cardiology')).toBeInTheDocument();
    expect(within(doctorsSection).getByText('15 years experience')).toBeInTheDocument();
    expect(within(doctorsSection).getByText('₹1,200')).toBeInTheDocument();
    expect(within(doctorsSection).getByText('Online')).toBeInTheDocument();

    expect(within(doctorsSection).getByText('Dr. Priya Nair')).toBeInTheDocument();
    expect(within(doctorsSection).getByText('₹900')).toBeInTheDocument();
    expect(within(doctorsSection).getByText('Scheduled')).toBeInTheDocument();
  });

  it('renders empty state when no doctors are available', async () => {
    vi.mocked(api.get).mockResolvedValueOnce({
      data: { success: true, data: { doctors: [] } },
    });

    renderHomePage();

    expect(
      await screen.findByText(/No doctors currently available/i)
    ).toBeInTheDocument();
  });

  it('renders error state with retry button and retries on click', async () => {
    const user = userEvent.setup();
    vi.mocked(api.get).mockRejectedValueOnce(new Error('Network error'));

    renderHomePage();

    expect(await screen.findByText(/Unable to load doctors/i)).toBeInTheDocument();
    const retryButton = screen.getByRole('button', { name: /^Retry$/i });
    expect(retryButton).toBeInTheDocument();

    vi.mocked(api.get).mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          doctors: [
            {
              _id: 'doc-1',
              name: 'Dr. Rajesh Kulkarni',
              specialty: 'Cardiology',
              experienceYears: 15,
              consultationFee: 1200,
              clinicRoom: 'Room 101',
              isOnline: true,
            },
          ],
        },
      },
    });

    const doctorsSection = document.getElementById('available-doctors') as HTMLElement;
    await user.click(retryButton);
    expect(await within(doctorsSection).findByText('Dr. Rajesh Kulkarni')).toBeInTheDocument();
  });

  it('renders 8 clinical specialties linking to specialty search', () => {
    vi.mocked(api.get).mockResolvedValueOnce({
      data: { success: true, data: { doctors: [] } },
    });

    renderHomePage();

    const expectedSpecialties = [
      'Cardiology',
      'Dermatology',
      'Orthopedics',
      'Pediatrics',
      'General Medicine',
      'Gynecology',
      'ENT',
      'Neurology',
    ];

    const specialtiesSection = document.getElementById('specialties') as HTMLElement;
    expectedSpecialties.forEach((spec) => {
      const link = within(specialtiesSection).getByRole('link', { name: new RegExp(`\\b${spec}\\b`, 'i') });
      expect(link).toHaveAttribute('href', `/doctors?specialty=${encodeURIComponent(spec)}`);
    });
  });

  it('renders clinic information card with address, hours, and phone', () => {
    vi.mocked(api.get).mockResolvedValueOnce({
      data: { success: true, data: { doctors: [] } },
    });

    renderHomePage();

    expect(screen.getByText('14 Turner Road, Bandra West, Mumbai 400050')).toBeInTheDocument();
    expect(screen.getByText('+91 98201 22334')).toBeInTheDocument();
    expect(screen.getByText(/Monday – Saturday: 08:00 AM – 08:00 PM/i)).toBeInTheDocument();
  });
});
