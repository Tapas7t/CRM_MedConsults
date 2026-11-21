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

  it('renders hero headline, exact supporting sentence, and search controls without location field', () => {
    vi.mocked(api.get).mockResolvedValueOnce({
      data: { success: true, data: { doctors: [] } },
    });

    renderHomePage();

    // Verify patient-facing headline
    const heroHeading = screen.getByRole('heading', { level: 1 });
    expect(heroHeading).toHaveTextContent(/Healthcare, made simpler\./i);
    expect(heroHeading).toHaveTextContent(/Care that connects\./i);
    expect(heroHeading).not.toHaveTextContent(/CRM/i);

    // Eyebrow pill
    expect(
      screen.getByText('YOUR HEALTH, OUR PRIORITY')
    ).toBeInTheDocument();

    // Exact required supporting sentence
    expect(
      screen.getByText(
        'Discover trusted doctors, book appointments, and experience a more connected approach to in-clinic healthcare.'
      )
    ).toBeInTheDocument();

    // Search bar elements: Specialty and Doctor name ONLY (NO location field)
    expect(screen.getByLabelText(/Select medical specialty/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Doctor name or condition/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Find Doctors$/i })).toBeInTheDocument();
    expect(screen.queryByPlaceholderText(/location|city|mumbai/i)).not.toBeInTheDocument();

    // Action buttons
    const heroSection = document.querySelector('section[aria-labelledby="hero-heading"]') as HTMLElement;
    expect(within(heroSection).getByRole('link', { name: /Find a doctor/i })).toBeInTheDocument();
    expect(within(heroSection).getByRole('link', { name: /Create patient account/i })).toBeInTheDocument();

    // QueuePass sample card rendered in hero scene
    expect(within(heroSection).getByTestId('sample-pass-label')).toHaveTextContent(/Sample pass/i);
    expect(within(heroSection).getByTestId('appointment-code-text')).toHaveTextContent('APT-8X92KM');
  });

  it('fails if any removed banned claims or header portal links appear on the home page', () => {
    vi.mocked(api.get).mockResolvedValueOnce({
      data: { success: true, data: { doctors: [] } },
    });

    const { container } = renderHomePage();
    const pageText = container.textContent || '';

    // Prohibited banned phrases per specification
    const bannedPhrases = [
      'MMC Verified',
      'Council-registered',
      '340+',
      'Mumbai network',
      'live queue',
    ];

    bannedPhrases.forEach((phrase) => {
      const regex = new RegExp(phrase, 'i');
      expect(pageText).not.toMatch(regex);
    });

    // Prohibited header links
    const header = document.querySelector('header');
    if (header) {
      expect(within(header).queryByText(/Doctor Portal/i)).not.toBeInTheDocument();
      expect(within(header).queryByText(/Admin Login/i)).not.toBeInTheDocument();
    }
  });

  it('renders "Doctors available this week" heading', () => {
    vi.mocked(api.get).mockResolvedValueOnce({
      data: { success: true, data: { doctors: [] } },
    });

    renderHomePage();

    expect(
      screen.getByRole('heading', { name: /^Doctors available this week$/i })
    ).toBeInTheDocument();
  });

  it('renders four honest trust strip points without false compliance claims', () => {
    vi.mocked(api.get).mockResolvedValueOnce({
      data: { success: true, data: { doctors: [] } },
    });

    renderHomePage();

    const trustSection = document.querySelector('section[aria-labelledby="trust-strip-heading"]') as HTMLElement;
    expect(within(trustSection).getByRole('heading', { name: /^Pay at the clinic$/i })).toBeInTheDocument();
    expect(within(trustSection).getByRole('heading', { name: /^Slot locking$/i })).toBeInTheDocument();
    expect(within(trustSection).getByRole('heading', { name: /^Digital OPD queue pass$/i })).toBeInTheDocument();
    expect(within(trustSection).getByRole('heading', { name: /^In-clinic care only$/i })).toBeInTheDocument();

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
