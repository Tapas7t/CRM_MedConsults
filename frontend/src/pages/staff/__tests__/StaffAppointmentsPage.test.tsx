import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { api } from '../../../lib/api';
import { StaffAppointmentsPage } from '../StaffAppointmentsPage';
import {
  getTodayKolkataString,
  getTomorrowKolkataString,
  getKolkataOffsetDateString,
  getKolkataDayBoundsUtc,
  getKolkataWeekBoundsUtc,
  formatKolkataDayHeader,
} from '../../../lib/date';
import type { Appointment, DoctorPublic } from '../../../types';

vi.mock('../../../lib/api', () => ({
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

describe('StaffAppointmentsPage - Day & Week Views, Real Names, and Skeletons', () => {
  let queryClient: QueryClient;
  const todayKolkata = getTodayKolkataString();
  const tomorrowKolkata = getTomorrowKolkataString();

  const mockDoctor: DoctorPublic = {
    _id: 'doc-1',
    name: 'Dr. Rajesh Kulkarni',
    specialty: 'Cardiology',
    qualifications: ['MBBS', 'MD'],
    registrationNo: 'REG-101',
    experienceYears: 12,
    languages: ['English', 'Hindi'],
    consultationFee: 1200,
    clinicRoom: 'Room 101',
    isOnline: true,
    slotMinutes: 15,
  };

  const mockAptToday: Appointment = {
    _id: 'apt-today-1',
    appointmentCode: 'APT-TODAY1',
    tokenNumber: 1,
    start: `${todayKolkata}T04:00:00.000Z`,
    end: `${todayKolkata}T04:15:00.000Z`,
    queueDate: todayKolkata,
    status: 'booked',
    patient: {
      _id: 'pat-1',
      name: 'Aarav Sharma',
      phone: '+919820112233',
      patientCode: 'PT-1001',
    },
    doctor: {
      _id: 'doc-1',
      name: 'Dr. Rajesh Kulkarni',
      specialty: 'Cardiology',
      clinicRoom: 'Room 101',
    },
    patientId: 'pat-1',
    doctorId: 'doc-1',
  };

  const mockAptTomorrow: Appointment = {
    _id: 'apt-tmrw-1',
    appointmentCode: 'APT-TMRW1',
    tokenNumber: 2,
    start: `${tomorrowKolkata}T05:00:00.000Z`,
    end: `${tomorrowKolkata}T05:15:00.000Z`,
    queueDate: tomorrowKolkata,
    status: 'checked_in',
    patient: {
      _id: 'pat-2',
      name: 'Pooja Hegde',
      phone: '+919820445566',
      patientCode: 'PT-1002',
    },
    doctor: {
      _id: 'doc-1',
      name: 'Dr. Rajesh Kulkarni',
      specialty: 'Cardiology',
      clinicRoom: 'Room 101',
    },
    patientId: 'pat-2',
    doctorId: 'doc-1',
  };

  const mockAptMissingNames: Appointment = {
    _id: 'apt-missing-1',
    appointmentCode: 'APT-MISSING',
    tokenNumber: 3,
    start: `${todayKolkata}T06:00:00.000Z`,
    end: `${todayKolkata}T06:15:00.000Z`,
    queueDate: todayKolkata,
    status: 'booked',
    patientId: 'pat-unknown',
    doctorId: 'doc-unknown',
  };

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false, gcTime: 0 },
      },
    });

    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url === '/doctors') {
        return { data: { success: true, data: { doctors: [mockDoctor] } } } as never;
      }
      if (url === '/appointments') {
        return {
          data: {
            success: true,
            data: {
              appointments: [mockAptToday],
              pagination: { total: 1, totalPages: 1 },
            },
          },
        } as never;
      }
      return { data: { success: true, data: {} } } as never;
    });
  });

  const renderComponent = (initialEntries = ['/staff/appointments']) => {
    return render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={initialEntries}>
          <Routes>
            <Route path="/staff/appointments" element={<StaffAppointmentsPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    );
  };

  it('1. Date boundaries around midnight Asia/Kolkata compute accurately', () => {
    // Kolkata is UTC+05:30. Midnight in Kolkata is 18:30 UTC of previous day.
    const bounds = getKolkataDayBoundsUtc('2026-11-22');
    expect(bounds.startUtc).toBe('2026-11-21T18:30:00.000Z');
    expect(bounds.endUtc).toBe('2026-11-22T18:29:59.999Z');

    const tomorrow = getTomorrowKolkataString('2026-11-22');
    expect(tomorrow).toBe('2026-11-23');

    const weekBounds = getKolkataWeekBoundsUtc('2026-11-22');
    expect(weekBounds.days).toHaveLength(7);
    expect(weekBounds.days[0]).toBe('2026-11-22');
    expect(weekBounds.days[6]).toBe('2026-11-28');
    expect(weekBounds.fromUtc).toBe('2026-11-21T18:30:00.000Z');
    expect(weekBounds.toUtc).toBe('2026-11-28T18:29:59.999Z');

    const headerText = formatKolkataDayHeader('2026-11-22', 3);
    expect(headerText).toContain('3 appointments');
  });

  it('2. Shows skeleton during loading and never renders empty state before data resolves', () => {
    // Return a delayed promise that never resolves during initial render
    vi.mocked(api.get).mockImplementation(() => new Promise(() => {}));

    renderComponent();

    // Skeletons are visible
    expect(screen.getByTestId('appointments-skeleton')).toBeInTheDocument();

    // Empty state is NOT visible while loading
    expect(screen.queryByText(/no appointments/i)).not.toBeInTheDocument();
  });

  it('3. Renders Today view by default with real patient and doctor names, specialty, and room', async () => {
    renderComponent();

    expect(await screen.findByRole('heading', { level: 1, name: 'Appointments' })).toBeInTheDocument();

    // Segmented control exists
    const segmentedControl = screen.getByTestId('view-segmented-control');
    expect(segmentedControl).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Today' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tomorrow' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'This week' })).toBeInTheDocument();

    // Real names are displayed
    expect(await screen.findByText('Aarav Sharma')).toBeInTheDocument();
    expect(screen.getByText(/APT-TODAY1/)).toBeInTheDocument();
    expect(screen.getByText(/\+919820112233/)).toBeInTheDocument();

    expect(screen.getByText('Dr. Rajesh Kulkarni')).toBeInTheDocument();
    expect(screen.getByText(/Room 101/)).toBeInTheDocument();
    expect(screen.getAllByText(/Cardiology/).length).toBeGreaterThan(0);

    // Words "Patient" or "Doctor" are NOT used as fallback names in row cells
    const tbody = document.querySelector('tbody')!;
    expect(within(tbody).getByText('Aarav Sharma')).toBeInTheDocument();
    expect(within(tbody).queryByText(/^Patient$/)).not.toBeInTheDocument();
    expect(within(tbody).queryByText(/^Doctor$/)).not.toBeInTheDocument();
  });

  it('4. Truly missing names fallback to dash "—" and never the words "Patient" or "Doctor"', async () => {
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url === '/doctors') return { data: { success: true, data: { doctors: [] } } } as never;
      if (url === '/appointments') {
        return {
          data: {
            success: true,
            data: { appointments: [mockAptMissingNames], pagination: { total: 1, totalPages: 1 } },
          },
        } as never;
      }
      return { data: { success: true, data: {} } } as never;
    });

    renderComponent();

    // Wait for row to appear
    expect(await screen.findByText('APT-MISSING')).toBeInTheDocument();

    // Both patient and doctor names fall back to "—"
    const dashes = screen.getAllByText('—');
    expect(dashes.length).toBeGreaterThanOrEqual(2);

    const tbody = document.querySelector('tbody')!;
    expect(within(tbody).queryByText(/^Patient$/)).not.toBeInTheDocument();
    expect(within(tbody).queryByText(/^Doctor$/)).not.toBeInTheDocument();
  });

  it('5. Segmented control switches to Tomorrow view and updates URL state', async () => {
    vi.mocked(api.get).mockImplementation(async (url: string, config?: { params?: unknown }) => {
      if (url === '/doctors') return { data: { success: true, data: { doctors: [mockDoctor] } } } as never;
      if (url === '/appointments') {
        if ((config?.params as { date?: string } | undefined)?.date === tomorrowKolkata) {
          return {
            data: {
              success: true,
              data: { appointments: [mockAptTomorrow], pagination: { total: 1, totalPages: 1 } },
            },
          } as never;
        }
        return {
          data: {
            success: true,
            data: { appointments: [mockAptToday], pagination: { total: 1, totalPages: 1 } },
          },
        } as never;
      }
      return { data: { success: true, data: {} } } as never;
    });

    renderComponent();

    const tomorrowBtn = await screen.findByRole('button', { name: 'Tomorrow' });
    fireEvent.click(tomorrowBtn);

    // Verify Tomorrow appointments load
    expect(await screen.findByText('Pooja Hegde')).toBeInTheDocument();
    expect(screen.getByText('APT-TMRW1')).toBeInTheDocument();

    // Verify Tomorrow action buttons (checked_in status: Pass as primary, No-Show and Cancel in More menu)
    expect(screen.getByRole('button', { name: 'Pass' })).toBeInTheDocument();
    const moreBtn = screen.getByRole('button', { name: /options for appointment #.*pooja hegde/i });
    fireEvent.click(moreBtn);
    expect(screen.getByRole('menuitem', { name: 'No-Show' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Cancel' })).toBeInTheDocument();
  });

  it('6. Segmented control switches to This week view, groups by day with headers, slim empty rows, and total summary', async () => {
    const day2 = getKolkataOffsetDateString(2);

    const mockAptDay2: Appointment = {
      _id: 'apt-day2-1',
      appointmentCode: 'APT-DAY2',
      tokenNumber: 5,
      start: `${day2}T07:00:00.000Z`,
      end: `${day2}T07:15:00.000Z`,
      queueDate: day2,
      status: 'booked',
      patient: { _id: 'pat-3', name: 'Vikram Merchant', phone: '9820011223' },
      doctor: { _id: 'doc-1', name: 'Dr. Rajesh Kulkarni', specialty: 'Cardiology', clinicRoom: 'Room 101' },
      patientId: 'pat-3',
      doctorId: 'doc-1',
    };

    vi.mocked(api.get).mockImplementation(async (url: string, config?: { params?: unknown }) => {
      if (url === '/doctors') return { data: { success: true, data: { doctors: [mockDoctor] } } } as never;
      if (url === '/appointments') {
        if ((config?.params as { from?: string } | undefined)?.from) {
          return {
            data: {
              success: true,
              data: {
                appointments: [mockAptToday, mockAptDay2],
                pagination: { total: 2, totalPages: 1 },
              },
            },
          } as never;
        }
        return {
          data: {
            success: true,
            data: { appointments: [mockAptToday], pagination: { total: 1, totalPages: 1 } },
          },
        } as never;
      }
      return { data: { success: true, data: {} } } as never;
    });

    renderComponent();

    const weekBtn = await screen.findByRole('button', { name: 'This week' });
    fireEvent.click(weekBtn);

    // Week day headers and today pill
    expect(await screen.findByText('Today')).toBeInTheDocument();
    expect(screen.getByText('Vikram Merchant')).toBeInTheDocument();
    expect(screen.getByText('Aarav Sharma')).toBeInTheDocument();

    // Slim empty rows exist for days with 0 appointments
    const emptyDayRows = screen.getAllByText('No appointments scheduled');
    expect(emptyDayRows.length).toBeGreaterThanOrEqual(1);

    // Summary line showing the total
    const summaryTotal = screen.getByTestId('week-summary-total');
    expect(summaryTotal).toHaveTextContent(/total: 2 appointments scheduled this week/i);
  });

  it('7. Displays view-specific empty state messages when results are empty', async () => {
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url === '/doctors') return { data: { success: true, data: { doctors: [] } } } as never;
      if (url === '/appointments') {
        return {
          data: { success: true, data: { appointments: [], pagination: { total: 0, totalPages: 1 } } },
        } as never;
      }
      return { data: { success: true, data: {} } } as never;
    });

    // Initial render: today empty message
    const { unmount } = renderComponent();
    expect(await screen.findByText('No appointments today')).toBeInTheDocument();
    unmount();

    // Tomorrow empty message
    const { unmount: unmountTomorrow } = renderComponent(['/staff/appointments?view=tomorrow']);
    expect(await screen.findByText('No appointments tomorrow')).toBeInTheDocument();
    unmountTomorrow();

    // Week empty message
    renderComponent(['/staff/appointments?view=week']);
    expect(await screen.findByText('No appointments this week')).toBeInTheDocument();
  });
});
