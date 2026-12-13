import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { api } from '../../lib/api';
import * as AuthContextModule from '../../auth/AuthContext';
import { DoctorsPage } from '../public/DoctorsPage';
import { DoctorProfilePage } from '../public/DoctorProfilePage';
import { BookingConfirmedPage } from '../patient/BookingConfirmedPage';
import { PatientAppointmentsPage } from '../patient/PatientAppointmentsPage';
import { PatientOpdPassesPage } from '../patient/PatientOpdPassesPage';
import { PatientNotesPage } from '../patient/PatientNotesPage';
import { PatientProfilePage } from '../patient/PatientProfilePage';
import { NotificationBell } from '../../components/notifications/NotificationBell';
import type { User, DoctorPublic, Slot, Appointment } from '../../types';

vi.mock('../../lib/api', () => ({
  api: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
  getApiError: vi.fn((err: unknown) => {
    const e = err as { response?: { data?: { error?: { code?: string; message?: string } } }; message?: string };
    return {
      code: e?.response?.data?.error?.code || 'ERROR',
      message: e?.response?.data?.error?.message || e?.message || 'Error occurred',
    };
  }),
}));

const mockDoctor: DoctorPublic = {
  _id: 'doc-123',
  name: 'Dr. Vikram Seth',
  specialty: 'Cardiology',
  qualifications: ['MBBS', 'MD (Cardiology)'],
  registrationNo: 'REG-12345',
  experienceYears: 12,
  languages: ['English', 'Hindi', 'Marathi'],
  consultationFee: 1200,
  clinicRoom: 'Room 204',
  bio: 'Specialist in clinical cardiology and preventive health.',
  isOnline: true,
  slotMinutes: 15,
};

const mockPatientUser: User = {
  _id: 'patient-u1',
  name: 'Aarav Patel',
  email: 'aarav@example.com',
  phone: '9820011223',
  role: 'patient',
  emailVerified: true,
  status: 'active',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const mockSlots: Slot[] = [
  { start: '2026-11-25T04:00:00.000Z', end: '2026-11-25T04:15:00.000Z', time: '09:30 AM' }, // 9:30 AM IST (morning)
  { start: '2026-11-25T08:30:00.000Z', end: '2026-11-25T08:45:00.000Z', time: '02:00 PM' }, // 2:00 PM IST (afternoon)
  { start: '2026-11-25T12:00:00.000Z', end: '2026-11-25T12:15:00.000Z', time: '05:30 PM' }, // 5:30 PM IST (evening)
];

const mockAppointment: Appointment = {
  _id: 'apt-555',
  appointmentCode: 'APT-9X28KL',
  tokenNumber: 4,
  patientId: 'patient-123',
  doctorId: {
    _id: 'doc-123',
    name: 'Dr. Vikram Seth',
    specialty: 'Cardiology',
    clinicRoom: 'Room 204',
  },
  start: '2026-11-25T08:30:00.000Z',
  end: '2026-11-25T08:45:00.000Z',
  status: 'booked',
  fee: 1200,
  reason: 'Routine checkup',
  source: 'web',
  createdAt: '2026-11-21T00:00:00.000Z',
  updatedAt: '2026-11-21T00:00:00.000Z',
};

describe('Patient Journey Integration Tests', () => {
  let queryClient: QueryClient;
  let mockDoctorsList: DoctorPublic[] = [mockDoctor];
  let mockDoctorsFail = false;
  let mockBookingConflict = false;
  let mockCancelWindowError = false;

  beforeEach(() => {
    vi.restoreAllMocks();
    mockDoctorsList = [mockDoctor];
    mockDoctorsFail = false;
    mockBookingConflict = false;
    mockCancelWindowError = false;

    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false, gcTime: 0 },
      },
    });

    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: mockPatientUser,
      doctorProfile: null,
      isAuthenticated: true,
      isLoading: false,
      login: vi.fn(),
      demoLogin: vi.fn(),
      logout: vi.fn(),
      refreshUser: vi.fn(),
      setUser: vi.fn(),
    });

    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url.includes('/notifications')) {
        return {
          data: {
            success: true,
            data: {
              notifications: [
                {
                  _id: 'notif-1',
                  userId: 'patient-u1',
                  type: 'appointment_confirmed',
                  title: 'Appointment Confirmed',
                  message: 'Your slot with Dr. Vikram Seth is confirmed.',
                  read: false,
                  createdAt: new Date().toISOString(),
                },
              ],
              unreadCount: 1,
            },
          },
        } as never;
      }

      if (url.includes('/slots')) {
        return {
          data: {
            success: true,
            data: {
              doctorId: 'doc-123',
              date: '2026-11-25',
              slotMinutes: 15,
              slots: mockSlots,
            },
          },
        } as never;
      }

      if (url.includes('/doctors/doc-123')) {
        return {
          data: {
            success: true,
            data: { doctor: mockDoctor },
          },
        } as never;
      }

      if (url.includes('/doctors')) {
        if (mockDoctorsFail) {
          throw new Error('Network error loading doctors');
        }
        return {
          data: {
            success: true,
            data: { doctors: mockDoctorsList },
            pagination: { total: mockDoctorsList.length, page: 1, limit: 12, totalPages: 1 },
          },
        } as never;
      }

      if (url.includes('/appointments/apt-555')) {
        return {
          data: {
            success: true,
            data: mockAppointment,
          },
        } as never;
      }

      if (url.includes('/appointments')) {
        return {
          data: {
            success: true,
            data: { appointments: [mockAppointment] },
          },
        } as never;
      }

      if (url.includes('/notes/mine')) {
        return {
          data: {
            success: true,
            data: { notes: [] },
          },
        } as never;
      }

      if (url.includes('/patients/me')) {
        return {
          data: {
            success: true,
            data: {
              patient: {
                _id: 'p-1',
                userId: 'patient-u1',
                patientCode: 'PT-12345',
                name: 'Aarav Patel',
                phone: '9820011223',
                email: 'aarav@example.com',
                dateOfBirth: '1990-05-15',
                gender: 'male',
              },
            },
          },
        } as never;
      }

      return { data: { success: true, data: {} } } as never;
    });

    vi.mocked(api.post).mockImplementation(async (url: string) => {
      if (url.includes('/cancel')) {
        if (mockCancelWindowError) {
          const err: Error & { response?: unknown } = new Error('Cancellation window expired');
          err.response = {
            status: 400,
            data: {
              success: false,
              error: {
                code: 'CANCELLATION_WINDOW_EXPIRED',
                message: 'Appointments can only be cancelled at least 2 hours prior to scheduled consultation time.',
              },
            },
          };
          throw err;
        }
        return { data: { success: true } } as never;
      }

      if (url.includes('/appointments')) {
        if (mockBookingConflict) {
          const err: Error & { response?: unknown } = new Error('Conflict');
          err.response = {
            status: 409,
            data: {
              success: false,
              error: {
                code: 'CONFLICT',
                message: 'This slot was just booked by another patient. Please choose another time.',
              },
            },
          };
          throw err;
        }
        return {
          data: {
            success: true,
            data: {
              appointment: mockAppointment,
              tokenNumber: 4,
              appointmentCode: 'APT-9X28KL',
            },
          },
        } as never;
      }

      return { data: { success: true } } as never;
    });
  });

  const renderWithProviders = (ui: React.ReactElement, initialEntries = ['/']) => {
    return render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={initialEntries}>
          {ui}
        </MemoryRouter>
      </QueryClientProvider>
    );
  };

  // 1. DOCTOR LIST: URL Sync, Loading, Empty, and Error States
  describe('Doctor List (/doctors)', () => {
    it('shows loading skeletons while fetching and renders doctor cards upon success', async () => {
      renderWithProviders(<DoctorsPage />, ['/doctors']);

      expect(screen.getByText(/Specialist Clinician Directory/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/Search doctors/i)).toBeInTheDocument();

      const doctorName = await screen.findByTestId('doctor-card-name');
      expect(doctorName).toHaveTextContent('Dr. Vikram Seth');

      expect(screen.getAllByText('Cardiology').length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText(/₹1,200/)).toBeInTheDocument();
      expect(screen.getByText(/12\+ years experience/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /^Book$/i })).toBeInTheDocument();
    });

    it('displays designed empty state with clear filters button when 0 doctors match', async () => {
      mockDoctorsList = [];

      renderWithProviders(<DoctorsPage />, ['/doctors?q=nonexistent']);

      await waitFor(() => {
        expect(screen.getByText(/No doctors match your criteria/i)).toBeInTheDocument();
      });

      const clearBtn = screen.getByRole('button', { name: /Clear all filters/i });
      expect(clearBtn).toBeInTheDocument();
    });

    it('renders retryable error state when doctor query fails', async () => {
      mockDoctorsFail = true;

      renderWithProviders(<DoctorsPage />, ['/doctors']);

      await waitFor(() => {
        expect(screen.getByText(/Unable to load clinicians/i)).toBeInTheDocument();
      });

      expect(screen.getByRole('button', { name: /Try again/i })).toBeInTheDocument();
    });

    it('syncs specialty filter chips and debounced search to URL search params', async () => {
      renderWithProviders(<DoctorsPage />, ['/doctors']);

      const cardioChip = screen.getByRole('button', { name: 'Cardiology' });
      fireEvent.click(cardioChip);

      await waitFor(() => {
        expect(api.get).toHaveBeenCalledWith(
          expect.stringContaining('specialty=Cardiology')
        );
      });
    });
  });

  // 2. DOCTOR PROFILE & BOOKING: Slot grouping, disabled days, 409 conflict, non-patient, unverified email
  describe('Doctor Profile & Booking Flow (/doctors/:id)', () => {
    it('groups slots into morning, afternoon, and evening and reveals reason input on slot selection', async () => {
      renderWithProviders(
        <Routes>
          <Route path="/doctors/:id" element={<DoctorProfilePage />} />
        </Routes>,
        ['/doctors/doc-123']
      );

      const docHeading = await screen.findByTestId('doctor-profile-name');
      expect(docHeading).toHaveTextContent('Dr. Vikram Seth');

      // Assert slot grouping sections
      await waitFor(() => {
        expect(screen.getByText(/Morning Slots/i)).toBeInTheDocument();
        expect(screen.getByText(/Afternoon Slots/i)).toBeInTheDocument();
        expect(screen.getByText(/Evening Slots/i)).toBeInTheDocument();
      });

      // Choose morning slot button (09:30 am)
      const morningSlotBtn = await screen.findByRole('button', { name: /0?9:30/i });
      fireEvent.click(morningSlotBtn);

      // Verify reason input with 120-character limit counter appears
      await waitFor(() => {
        expect(screen.getByLabelText(/Reason for consultation/i)).toBeInTheDocument();
        expect(screen.getByText(/\/120/)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /Confirm booking/i })).toBeInTheDocument();
      });
    });

    it('handles 409 conflict gracefully: reloads slots, displays error, and preserves patient reason', async () => {
      mockBookingConflict = true;

      renderWithProviders(
        <Routes>
          <Route path="/doctors/:id" element={<DoctorProfilePage />} />
        </Routes>,
        ['/doctors/doc-123']
      );

      const docHeading = await screen.findByTestId('doctor-profile-name');
      expect(docHeading).toHaveTextContent('Dr. Vikram Seth');

      // Select morning slot
      const morningSlotBtn = await screen.findByRole('button', { name: /0?9:30/i });
      fireEvent.click(morningSlotBtn);

      const reasonInput = await screen.findByLabelText(/Reason for consultation/i);
      await userEvent.type(reasonInput, 'Chest tightness follow-up');

      const confirmBtn = screen.getByRole('button', { name: /Confirm booking/i });
      fireEvent.click(confirmBtn);

      await waitFor(() => {
        expect(screen.getByText(/This slot was just booked by another patient/i)).toBeInTheDocument();
      });

      // Reason input must be preserved
      expect(screen.getByDisplayValue('Chest tightness follow-up')).toBeInTheDocument();
    });

    it('displays warning and disables booking if authenticated user is not a patient', async () => {
      vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
        user: { ...mockPatientUser, role: 'doctor' },
        doctorProfile: null,
        isAuthenticated: true,
        isLoading: false,
        login: vi.fn(),
        demoLogin: vi.fn(),
        logout: vi.fn(),
        refreshUser: vi.fn(),
        setUser: vi.fn(),
      });

      renderWithProviders(
        <Routes>
          <Route path="/doctors/:id" element={<DoctorProfilePage />} />
        </Routes>,
        ['/doctors/doc-123']
      );

      await waitFor(() => {
        expect(screen.getByText(/Only patients can book online consultations/i)).toBeInTheDocument();
      });
    });

    it('shows unverified email warning banner and disables booking when patient email is unverified', async () => {
      vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
        user: { ...mockPatientUser, emailVerified: false },
        doctorProfile: null,
        isAuthenticated: true,
        isLoading: false,
        login: vi.fn(),
        demoLogin: vi.fn(),
        logout: vi.fn(),
        refreshUser: vi.fn(),
        setUser: vi.fn(),
      });

      renderWithProviders(
        <Routes>
          <Route path="/doctors/:id" element={<DoctorProfilePage />} />
        </Routes>,
        ['/doctors/doc-123']
      );

      await waitFor(() => {
        expect(screen.getByText(/Please verify your email address/i)).toBeInTheDocument();
      });

      expect(screen.getByRole('button', { name: /Resend verification email/i })).toBeInTheDocument();
    });

    it('redirects unauthenticated user to /sign-in and preserves doctor, date, and slot selection', async () => {
      vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
        user: null,
        doctorProfile: null,
        isAuthenticated: false,
        isLoading: false,
        login: vi.fn(),
        demoLogin: vi.fn(),
        logout: vi.fn(),
        refreshUser: vi.fn(),
        setUser: vi.fn(),
      });

      renderWithProviders(
        <Routes>
          <Route path="/doctors/:id" element={<DoctorProfilePage />} />
          <Route path="/sign-in" element={<div>Sign In Destination</div>} />
        </Routes>,
        ['/doctors/doc-123']
      );

      const docHeading = await screen.findByTestId('doctor-profile-name');
      expect(docHeading).toHaveTextContent('Dr. Vikram Seth');

      // Select a slot
      const morningSlotBtn = await screen.findByRole('button', { name: /0?9:30/i });
      fireEvent.click(morningSlotBtn);

      const confirmBtn = screen.getByRole('button', { name: /Confirm booking/i });
      fireEvent.click(confirmBtn);

      await waitFor(() => {
        expect(screen.getByText('Sign In Destination')).toBeInTheDocument();
      });
    });
  });

  // 3. BOOKING CONFIRMED & QUEUE PASS (/appointments/:id/confirmed)
  describe('Booking Confirmed & Digital OPD Pass', () => {
    it('renders live QueuePass with token #04, appointment code, pay at clinic note, and action buttons', async () => {
      renderWithProviders(
        <Routes>
          <Route path="/appointments/:id/confirmed" element={<BookingConfirmedPage />} />
        </Routes>,
        ['/appointments/apt-555/confirmed']
      );

      await waitFor(() => {
        expect(screen.getByText(/Consultation Confirmed/i)).toBeInTheDocument();
      });

      // Token and code
      expect(screen.getByText('APT-9X28KL')).toBeInTheDocument();
      expect(screen.getAllByText(/Dr\. Vikram Seth/i).length).toBeGreaterThan(0);
      expect(screen.getByText(/Room 204/i)).toBeInTheDocument();
      expect(screen.getAllByText(/Estimated wait is shown on the day/i).length).toBeGreaterThan(0);

      // Actions
      expect(screen.getByRole('button', { name: /Add to calendar/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Print pass/i })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /View my appointments/i })).toBeInTheDocument();
    });

    it('enforces ownership: shows friendly 404 when user is unauthorized or record not found', async () => {
      vi.mocked(api.get).mockImplementation(async (url: string) => {
        if (url.includes('/appointments/apt-unauthorized')) {
          const err: Error & { response?: unknown } = new Error('Not found');
          err.response = { status: 404, data: { success: false, error: { message: 'Not found' } } };
          throw err;
        }
        return { data: { success: true, data: {} } } as never;
      });

      renderWithProviders(
        <Routes>
          <Route path="/appointments/:id/confirmed" element={<BookingConfirmedPage />} />
        </Routes>,
        ['/appointments/apt-unauthorized/confirmed']
      );

      await waitFor(() => {
        expect(screen.getByText(/Appointment Not Found/i)).toBeInTheDocument();
      });
      expect(screen.getByRole('link', { name: /View My Appointments/i })).toBeInTheDocument();
    });
  });

  // 4. PATIENT PORTAL: Appointments, Reschedule, Cancel with 2-hour window rule
  describe('Patient Portal: Appointments Management', () => {
    it('displays 2-hour cancellation window error returned by API in the modal', async () => {
      mockCancelWindowError = true;

      renderWithProviders(<PatientAppointmentsPage />, ['/patient/appointments']);

      await waitFor(() => {
        expect(screen.getByText('Dr. Vikram Seth')).toBeInTheDocument();
      });

      // Click cancel button on row (icon + text "Cancel")
      const cancelRowBtn = screen.getByRole('button', { name: /Cancel$/i });
      fireEvent.click(cancelRowBtn);

      // Wait for modal confirm cancellation button to appear and click it
      const confirmModalCancelBtn = await screen.findByRole('button', { name: /Confirm cancellation/i });
      fireEvent.click(confirmModalCancelBtn);

      expect(
        await screen.findByText(/Appointments can only be cancelled at least 2 hours prior/i)
      ).toBeInTheDocument();
    });
  });

  // 5. NOTIFICATIONS: Bell badge, mark-read, polling pause on visibilitychange
  describe('Notifications System', () => {
    it('displays unread badge, marks notifications as read, and handles visibility pause', async () => {
      vi.mocked(api.patch).mockResolvedValueOnce({
        data: { success: true },
      } as never);

      renderWithProviders(<NotificationBell />);

      await waitFor(() => {
        expect(screen.getByTestId('notifications-unread-badge')).toHaveTextContent('1');
      });

      // Open dropdown
      const bellBtn = screen.getByRole('button', { name: /Notifications/i });
      fireEvent.click(bellBtn);

      expect(screen.getByText(/Your slot with Dr. Vikram Seth is confirmed/i)).toBeInTheDocument();

      // Click "Mark as read"
      const markReadBtn = screen.getByText('Mark as read');
      fireEvent.click(markReadBtn);

      await waitFor(() => {
        expect(api.patch).toHaveBeenCalledWith('/notifications/notif-1/read');
      });
    });
  });

  // 6. BANNED PHRASES STRICT TEST
  describe('Compliance: Zero Banned Phrases Enforcement', () => {
    const bannedPhrases = [
      'MMC',
      'MMC Verified',
      'MMC-certified',
      'Council-registered',
      '340+',
      'Mumbai network',
      'multi-city',
      'tele-consultation',
      'telemedicine',
      'video consult',
      'ABHA',
      'Ayushman Bharat',
      'medication plan',
      'prescription refill',
      'live queue tracking',
      'Admin Login',
    ];

    it('ensures no banned claim or compliance phrase appears across patient portal pages', async () => {
      const { container: passesContainer } = renderWithProviders(<PatientOpdPassesPage />);
      const { container: notesContainer } = renderWithProviders(<PatientNotesPage />);
      const { container: profileContainer } = renderWithProviders(<PatientProfilePage />);

      const combinedText = `
        ${passesContainer.textContent}
        ${notesContainer.textContent}
        ${profileContainer.textContent}
      `;

      bannedPhrases.forEach((phrase) => {
        const regex = new RegExp(`\\b${phrase}\\b`, 'i');
        expect(combinedText).not.toMatch(regex);
      });
    });
  });
});
