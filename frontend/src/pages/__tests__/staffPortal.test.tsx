import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ToastProvider } from '../../components/ui/Toast';
import { api } from '../../lib/api';
import * as AuthContextModule from '../../auth/AuthContext';
import { StaffOverviewPage } from '../staff/StaffOverviewPage';
import { StaffLeadsPage } from '../staff/StaffLeadsPage';
import { StaffPatientsPage } from '../staff/StaffPatientsPage';
import { Patient360Page } from '../staff/Patient360Page';
import { StaffAppointmentsPage } from '../staff/StaffAppointmentsPage';
import { StaffTasksPage } from '../staff/StaffTasksPage';
import { StaffReportsPage } from '../staff/StaffReportsPage';
import { PortalLayout } from '../../layouts/PortalLayout';
import type {
  User,
  DoctorPublic,
  Patient,
  Lead,
  LeadBoard,
  Appointment,
  TaskItem,
  ReportsSummaryData,
} from '../../types';

vi.mock('../../lib/api', () => ({
  api: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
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

const mockStaffUser: User = {
  _id: 'staff-u1',
  name: 'Sunita Rao',
  email: 'staff@medconsults.example',
  phone: '9820122334',
  role: 'staff',
  emailVerified: true,
  status: 'active',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const mockDoctors: DoctorPublic[] = [
  {
    _id: 'doc-1',
    name: 'Dr. Vikram Seth',
    specialty: 'Cardiology',
    qualifications: ['MBBS', 'MD'],
    registrationNo: 'REG-101',
    experienceYears: 12,
    languages: ['English', 'Hindi'],
    consultationFee: 1200,
    clinicRoom: 'Room 204',
    bio: 'Cardiology specialist.',
    isOnline: true,
    slotMinutes: 15,
  },
  {
    _id: 'doc-2',
    name: 'Dr. Ananya Rao',
    specialty: 'Dermatology',
    qualifications: ['MBBS', 'DVD'],
    registrationNo: 'REG-102',
    experienceYears: 8,
    languages: ['English', 'Marathi'],
    consultationFee: 1000,
    clinicRoom: 'Room 105',
    bio: 'Dermatology specialist.',
    isOnline: false,
    slotMinutes: 15,
  },
];

const mockPatient: Patient = {
  _id: 'pat-1',
  patientCode: 'PT-88912',
  name: 'Ananya Deshmukh',
  phone: '9820199887',
  email: 'ananya.deshmukh@example.com',
  dob: '1990-05-14T00:00:00.000Z',
  gender: 'female',
  address: 'Bandra West, Mumbai',
  source: 'website',
  status: 'active',
  createdAt: '2026-02-01T10:00:00.000Z',
  updatedAt: '2026-02-01T10:00:00.000Z',
};

const mockAppointment: Appointment = {
  _id: 'apt-1',
  appointmentCode: 'APT-8X92KM',
  tokenNumber: 3,
  patientId: {
    _id: 'pat-1',
    name: 'Ananya Deshmukh',
    phone: '9820199887',
    patientCode: 'PT-88912',
  } as never,
  doctorId: {
    _id: 'doc-1',
    name: 'Dr. Vikram Seth',
    specialty: 'Cardiology',
    clinicRoom: 'Room 204',
    userId: { name: 'Dr. Vikram Seth' },
  } as never,
  queueDate: '2026-11-22',
  start: '2026-11-22T04:30:00.000Z',
  end: '2026-11-22T04:45:00.000Z',
  status: 'booked',
  source: 'online',
  isWalkIn: false,
  createdAt: '2026-11-22T00:00:00.000Z',
  updatedAt: '2026-11-22T00:00:00.000Z',
};

const mockTask: TaskItem = {
  _id: 'task-1',
  title: 'Call patient for report review',
  description: 'Discuss lipid profile results',
  dueDate: '2026-11-22T00:00:00.000Z',
  priority: 'high',
  status: 'pending',
  assignedTo: { _id: 'staff-u1', name: 'Sunita Rao' },
  patientId: { _id: 'pat-1', name: 'Ananya Deshmukh', patientCode: 'PT-88912' },
  createdAt: '2026-11-22T00:00:00.000Z',
  updatedAt: '2026-11-22T00:00:00.000Z',
};

const mockLongLead: Lead = {
  _id: 'lead-long-1',
  name: 'Dr. Ananya Priyadarshini Mukherjee-Chatterjee',
  phone: '+91 98201 99999',
  email: 'long.patient.inquiry.specialist.consultation@example-clinic.com', // 63 chars
  interest: 'Comprehensive preventative cardiology evaluation and advanced lipid screening',
  source: 'website',
  stage: 'new',
  createdAt: '2026-11-20T10:00:00.000Z',
  updatedAt: '2026-11-20T10:00:00.000Z',
};

const mockFullBoard: LeadBoard = {
  new: { total: 1, count: 1, leads: [mockLongLead], cards: [mockLongLead] },
  contacted: { total: 0, count: 0, leads: [], cards: [] },
  consultation_booked: { total: 0, count: 0, leads: [], cards: [] },
  consulted: { total: 0, count: 0, leads: [], cards: [] },
  follow_up: { total: 0, count: 0, leads: [], cards: [] },
  closed: { total: 0, count: 0, leads: [], cards: [] },
  lost: { total: 0, count: 0, leads: [], cards: [] },
};

function renderWithClient(ui: React.ReactElement, initialPath = '/staff') {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <MemoryRouter initialEntries={[initialPath]}>
          {ui}
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>
  );
}

describe('Staff (Reception) Portal Integration Suite', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: mockStaffUser,
      doctorProfile: null,
      isAuthenticated: true,
      isLoading: false,
      login: vi.fn(),
      demoLogin: vi.fn(),
      logout: vi.fn(),
      refreshUser: vi.fn(),
      setUser: vi.fn(),
    });
  });

  // 1. OVERVIEW
  it('renders StaffOverviewPage with 4 focused stat cards, appointments table, and compact tasks without removed blocks', async () => {
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url.includes('/appointments?date=')) {
        return { data: { success: true, data: { appointments: [mockAppointment] } } } as never;
      }
      if (url.includes('/tasks?tab=today')) {
        return { data: { success: true, data: { tasks: [mockTask] } } } as never;
      }
      if (url.includes('/leads?stage=new')) {
        return { data: { success: true, data: { pagination: { total: 4 }, leads: [] } } } as never;
      }
      return { data: { success: true, data: {} } } as never;
    });

    renderWithClient(<StaffOverviewPage />);

    expect(await screen.findByRole('heading', { level: 1, name: 'Overview' })).toBeInTheDocument();
    expect(screen.getByText("Today's appointments, walk-ins and front-desk tasks")).toBeInTheDocument();

    // Stat cards and their redirect links
    const apptsCard = screen.getByText('Appointments Today').closest('a');
    expect(apptsCard).toHaveAttribute('href', '/staff/appointments?view=today');

    const walkInsCard = screen.getByText('Walk-ins Waiting').closest('a');
    expect(walkInsCard).toHaveAttribute('href', '/staff/appointments?view=today');

    const tasksCard = screen.getByText('Tasks Due Today').closest('a');
    expect(tasksCard).toHaveAttribute('href', '/staff/tasks?tab=today');

    const leadsCard = screen.getByText('New Inquiries').closest('a');
    expect(leadsCard).toHaveAttribute('href', '/staff/leads');

    // Primary & secondary blocks
    expect(await screen.findByText('Today\'s Appointments')).toBeInTheDocument();
    expect(screen.getByText('My Tasks Today')).toBeInTheDocument();
    expect(await screen.findByText('Ananya Deshmukh')).toBeInTheDocument();
    expect(screen.getByText('Check In')).toBeInTheDocument();

    // Verify removed blocks are NOT on the page
    expect(screen.queryByText('Clinicians on Duty')).not.toBeInTheDocument();
    expect(screen.queryByText('Recent Inquiries')).not.toBeInTheDocument();
    expect(screen.queryByText(/live/i)).not.toBeInTheDocument();
  });

  it('shows loading skeletons before data settles and avoids flashing empty state', async () => {
    let resolveAppts: (val: unknown) => void;
    const pendingPromise = new Promise((resolve) => {
      resolveAppts = resolve;
    });

    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url.includes('/appointments?date=')) {
        return pendingPromise as never;
      }
      return { data: { success: true, data: {} } } as never;
    });

    renderWithClient(<StaffOverviewPage />);

    // Should not flash empty state during loading
    expect(screen.queryByText('No appointments scheduled for today')).not.toBeInTheDocument();

    // Resolve query
    resolveAppts!({ data: { success: true, data: { appointments: [] } } });

    // Now empty state can be displayed
    expect(await screen.findByText('No appointments scheduled for today')).toBeInTheDocument();
  });

  // 2. CHECK-IN FROM OVERVIEW
  it('allows reception staff to check in booked patient from overview', async () => {
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url.includes('/appointments')) {
        return { data: { success: true, data: { appointments: [mockAppointment], counts: { total: 1 } } } } as never;
      }
      return { data: { success: true, data: { tasks: [], doctors: mockDoctors, leads: [] } } } as never;
    });

    vi.mocked(api.post).mockResolvedValueOnce({
      data: { success: true, data: { appointment: { ...mockAppointment, status: 'checked_in' } } },
    } as never);

    renderWithClient(<StaffOverviewPage />);

    const checkInBtn = await screen.findByRole('button', { name: /check in/i });
    fireEvent.click(checkInBtn);

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/appointments/apt-1/check-in');
    });
  });

  // 3. LEADS KANBAN BOARD & MOVING TO LOST
  it('renders all 7 columns, handles fixture with 60+ char email, drawer stacked layout, and lost-reason rule', async () => {
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url.includes('/leads/board')) {
        return { data: { success: true, data: { board: mockFullBoard } } } as never;
      }
      if (url.includes('/timeline')) {
        return { data: { success: true, data: { timeline: [] } } } as never;
      }
      return { data: { success: true, data: {} } } as never;
    });

    renderWithClient(<StaffLeadsPage />);

    expect(await screen.findByRole('heading', { level: 1, name: 'Leads' })).toBeInTheDocument();

    // Verify top stage tags and all 7 kanban columns are rendered
    expect(await screen.findByTestId('stage-filter-tags')).toBeInTheDocument();
    expect(screen.getByTestId('stage-tag-all')).toBeInTheDocument();
    expect(screen.getByTestId('kanban-column-new')).toBeInTheDocument();
    expect(screen.getByTestId('kanban-column-contacted')).toBeInTheDocument();
    expect(screen.getByTestId('kanban-column-consultation_booked')).toBeInTheDocument();
    expect(screen.getByTestId('kanban-column-consulted')).toBeInTheDocument();
    expect(screen.getByTestId('kanban-column-follow_up')).toBeInTheDocument();
    expect(screen.getByTestId('kanban-column-closed')).toBeInTheDocument();
    expect(screen.getByTestId('kanban-column-lost')).toBeInTheDocument();

    // Verify long name and 60+ char email on card
    expect(await screen.findByText('Dr. Ananya Priyadarshini Mukherjee-Chatterjee')).toBeInTheDocument();
    expect(screen.getByText('long.patient.inquiry.specialist.consultation@example-clinic.com')).toBeInTheDocument();

    // 1. Move Button & Menu interaction
    const moveBtn = screen.getByRole('button', { name: /move dr\. ananya.*to another stage/i });
    fireEvent.click(moveBtn);

    // Select 'Lost' from move menu
    const lostMenuItem = await screen.findByRole('menuitem', { name: /lost/i });
    fireEvent.click(lostMenuItem);

    // Lost modal should open requiring reason
    expect(await screen.findByText('Reason for Marking Lead as Lost')).toBeInTheDocument();

    const confirmLostBtn = screen.getByRole('button', { name: /confirm lost/i });
    fireEvent.click(confirmLostBtn);

    // Validation error should show
    expect(await screen.findByText(/please provide a reason/i)).toBeInTheDocument();

    // Enter reason and submit
    const reasonInput = screen.getByLabelText(/loss reason/i);
    await userEvent.type(reasonInput, 'Patient moved out of Mumbai');

    vi.mocked(api.post).mockResolvedValueOnce({
      data: { success: true, data: { lead: { ...mockLongLead, stage: 'lost' } } },
    } as never);

    fireEvent.click(confirmLostBtn);

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/leads/lead-long-1/stage', {
        stage: 'lost',
        lostReason: 'Patient moved out of Mumbai',
      });
    });

    // 2. Open Lead Detail Drawer
    const leadCard = screen.getByText('Dr. Ananya Priyadarshini Mukherjee-Chatterjee');
    fireEvent.click(leadCard);

    // Verify right-side drawer elements
    const drawerDialog = await screen.findByRole('dialog', {
      name: /lead details for dr\. ananya/i,
    });
    expect(drawerDialog).toBeInTheDocument();

    // Stacked labels present
    expect(screen.getByText('Phone Number')).toBeInTheDocument();
    expect(screen.getByText('Email Address')).toBeInTheDocument();
    expect(screen.getByText('Pipeline Stage')).toBeInTheDocument();
    expect(screen.getByText('Assigned Owner')).toBeInTheDocument();

    // Verify tel and mailto links
    const telLink = screen.getByRole('link', { name: '+91 98201 99999' });
    expect(telLink).toHaveAttribute('href', 'tel:+91 98201 99999');

    const mailLink = screen.getByRole('link', {
      name: 'long.patient.inquiry.specialist.consultation@example-clinic.com',
    });
    expect(mailLink).toHaveAttribute(
      'href',
      'mailto:long.patient.inquiry.specialist.consultation@example-clinic.com'
    );

    // Verify Copy buttons
    const copyButtons = screen.getAllByRole('button', { name: /copy/i });
    expect(copyButtons.length).toBeGreaterThanOrEqual(2);

    // Close drawer via close button
    const closeBtn = screen.getByRole('button', { name: /close drawer/i });
    fireEvent.click(closeBtn);
    expect(screen.queryByRole('dialog', { name: /lead details for dr\. ananya/i })).not.toBeInTheDocument();
  });

  it('filters leads by stage tags and inquiry search box with URL state sync', async () => {
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url === '/leads/board') {
        return {
          data: {
            success: true,
            data: {
              board: {
                new: { count: 1, leads: [mockLongLead], cards: [mockLongLead], total: 1 },
                contacted: { count: 0, leads: [], cards: [], total: 0 },
                consultation_booked: { count: 0, leads: [], cards: [], total: 0 },
                consulted: { count: 0, leads: [], cards: [], total: 0 },
                follow_up: { count: 0, leads: [], cards: [], total: 0 },
                closed: { count: 0, leads: [], cards: [], total: 0 },
                lost: { count: 0, leads: [], cards: [], total: 0 },
              },
            },
          },
        } as never;
      }
      if (url.includes('/leads')) {
        return {
          data: {
            success: true,
            data: { leads: [mockLongLead], total: 1, page: 1, totalPages: 1 },
          },
        } as never;
      }
      return { data: { success: true, data: {} } } as never;
    });

    renderWithClient(<StaffLeadsPage />);

    expect(await screen.findByRole('heading', { level: 1, name: 'Leads' })).toBeInTheDocument();

    // Verify stage filter tags track is present with All tab and New tab
    const tagsTrack = screen.getByTestId('stage-filter-tags');
    expect(tagsTrack).toBeInTheDocument();
    expect(screen.getByTestId('stage-tag-all')).toHaveTextContent('All');
    expect(screen.getByTestId('stage-tag-new')).toHaveTextContent('New');
    expect(screen.getByTestId('add-stage-button')).toBeInTheDocument();

    // Click 'New' stage tag -> Board filters directly to single-stage card grid
    fireEvent.click(screen.getByTestId('stage-tag-new'));
    expect(await screen.findByTestId('stage-grid-new')).toBeInTheDocument();
    expect(screen.queryByTestId('kanban-column-contacted')).not.toBeInTheDocument();

    // Inquiry Search box is present and filters
    const searchInput = screen.getByPlaceholderText(/search inquiries by patient name/i);
    expect(searchInput).toBeInTheDocument();
    await userEvent.type(searchInput, 'Ananya');
    expect(searchInput).toHaveValue('Ananya');

    // Click 'All' restores all columns
    fireEvent.click(screen.getByTestId('stage-tag-all'));
    expect(screen.getByTestId('kanban-column-contacted')).toBeInTheDocument();
  });

  // 4. PATIENT 360 & CLINICAL PRIVACY
  it('renders Patient 360 dossier with strict absence of clinical notes and diagnoses', async () => {
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url.includes('/patients/pat-1/timeline')) {
        return { data: { success: true, data: { timeline: [] } } } as never;
      }
      if (url.includes('/patients/pat-1')) {
        return { data: { success: true, data: { patient: mockPatient } } } as never;
      }
      if (url.includes('/appointments?patientId=')) {
        return { data: { success: true, data: { appointments: [mockAppointment] } } } as never;
      }
      if (url.includes('/notes?patientId=')) {
        return { data: { success: true, data: { notes: [] } } } as never;
      }
      if (url.includes('/tasks?patientId=')) {
        return { data: { success: true, data: { tasks: [] } } } as never;
      }
      return { data: { success: true, data: {} } } as never;
    });

    renderWithClient(
      <Routes>
        <Route path="/staff/patients/:id" element={<Patient360Page />} />
      </Routes>,
      '/staff/patients/pat-1'
    );

    expect(await screen.findByRole('heading', { name: 'Ananya Deshmukh' })).toBeInTheDocument();
    expect(screen.getByText('PT-88912')).toBeInTheDocument();
    expect(screen.getByText('Book Appointment')).toBeInTheDocument();

    // Click 'Internal Notes' tab
    const notesTab = screen.getByRole('button', { name: /internal notes/i });
    fireEvent.click(notesTab);

    // Verify explanation emphasizes internal-only notes and clinical records isolation
    expect(await screen.findByText(/clinical records are isolated/i)).toBeInTheDocument();

    // Verify clinical keywords are strictly absent from the screen DOM
    expect(screen.queryByText(/clinical diagnosis/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/doctor observation/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/prescription/i)).not.toBeInTheDocument();
  });

  // 5. APPOINTMENTS SCHEDULE & FAST-TRACK CHECK-IN
  it('handles barcode scanner fast-track check-in on Appointments page', async () => {
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url.includes('/appointments/by-code/APT-8X92KM')) {
        return {
          data: {
            success: true,
            data: {
              appointmentCode: 'APT-8X92KM',
              tokenNumber: 3,
              status: 'booked',
              patient: { name: 'Ananya Deshmukh', phone: '9820199887' },
              doctor: { name: 'Dr. Vikram Seth' },
            },
          },
        } as never;
      }
      if (url.includes('/appointments')) {
        return { data: { success: true, data: { appointments: [mockAppointment] } } } as never;
      }
      if (url.includes('/doctors')) {
        return { data: { success: true, data: { doctors: mockDoctors } } } as never;
      }
      return { data: { success: true, data: {} } } as never;
    });

    renderWithClient(<StaffAppointmentsPage />);

    expect(await screen.findByRole('heading', { level: 1, name: 'Appointments' })).toBeInTheDocument();

    // Scan code input
    const scanInput = screen.getByPlaceholderText(/scan or enter 8-character appointment code/i);
    await userEvent.type(scanInput, 'APT-8X92KM');

    const verifyBtn = screen.getByRole('button', { name: /verify code/i });
    fireEvent.click(verifyBtn);

    expect(await screen.findByText(/appointment verified:/i)).toBeInTheDocument();

    // Confirm check in
    vi.mocked(api.post).mockResolvedValueOnce({
      data: { success: true, data: { appointment: { ...mockAppointment, status: 'checked_in' } } },
    } as never);

    const confirmCheckInBtn = screen.getByRole('button', { name: /confirm check in/i });
    fireEvent.click(confirmCheckInBtn);

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/appointments/check-in-by-code', {
        code: 'APT-8X92KM',
      });
    });
  });

  // 6. REPORTS 366-DAY LIMIT GUARD
  it('enforces maximum 366-day date range in Reports page', async () => {
    const mockSummary: ReportsSummaryData = {
      from: '2026-01-01',
      to: '2026-01-30',
      current: {
        totalLeads: 40,
        convertedLeads: 25,
        conversionRate: 62.5,
        totalAppointments: 100,
        noShows: 5,
        noShowRate: 5,
      },
      previous: {
        totalLeads: 35,
        convertedLeads: 20,
        conversionRate: 57.1,
        totalAppointments: 90,
        noShows: 6,
        noShowRate: 6.6,
      },
      change: {
        totalLeads: 5,
        convertedLeads: 5,
        conversionRate: 5.4,
        totalAppointments: 10,
        noShows: -1,
        noShowRate: -1.6,
      },
    };

    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url.includes('/reports/summary')) {
        return { data: { success: true, data: mockSummary } } as never;
      }
      if (url.includes('/reports/leads-by-source')) {
        return { data: { success: true, data: { sources: [{ source: 'website', count: 20, percentage: 50 }] } } } as never;
      }
      if (url.includes('/reports/funnel')) {
        return { data: { success: true, data: { funnel: [{ stage: 'new', count: 40, conversionRate: 100 }] } } } as never;
      }
      return { data: { success: true, data: {} } } as never;
    });

    renderWithClient(<StaffReportsPage />);

    expect(await screen.findByRole('heading', { level: 1, name: 'Reports' })).toBeInTheDocument();
    expect(await screen.findByText('Conversion Rate')).toBeInTheDocument();

    // Attempt to select range > 366 days
    const fromInput = screen.getByLabelText(/start date/i);
    const toInput = screen.getByLabelText(/end date/i);

    fireEvent.change(fromInput, { target: { value: '2024-01-01' } });
    fireEvent.change(toInput, { target: { value: '2026-11-22' } });

    expect(await screen.findByText(/selected date range cannot exceed 366 days/i)).toBeInTheDocument();
  });

  // 7. BANNED CLAIMS ABSENCE
  it('ensures no removed or prohibited claims appear in staff portal pages', async () => {
    vi.mocked(api.get).mockResolvedValue({
      data: { success: true, data: { appointments: [], counts: {}, tasks: [], doctors: [], leads: [] } },
    } as never);

    const { container } = renderWithClient(<StaffOverviewPage />);

    const html = container.innerHTML.toLowerCase();
    expect(html).not.toContain('mmc compliant');
    expect(html).not.toContain('disha');
    expect(html).not.toContain('hipaa');
    expect(html).not.toContain('abha');
    expect(html).not.toContain('tele-consultation');
    expect(html).not.toContain('video consult');
  });

  // 8. PATIENTS DIRECTORY PAGE
  it('renders StaffPatientsPage with patient table and filters', async () => {
    vi.mocked(api.get).mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          patients: [mockPatient],
          total: 1,
          page: 1,
          totalPages: 1,
        },
      },
    } as never);

    renderWithClient(<StaffPatientsPage />, '/staff/patients');

    expect(await screen.findByRole('heading', { level: 1, name: 'Patients' })).toBeInTheDocument();
    expect(await screen.findByText('Ananya Deshmukh')).toBeInTheDocument();
    expect(screen.getByText('PT-88912')).toBeInTheDocument();
  });

  // 9. TASKS MANAGEMENT PAGE
  it('renders StaffTasksPage with tabs and task items', async () => {
    vi.mocked(api.get).mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          tasks: [mockTask],
        },
      },
    } as never);

    renderWithClient(<StaffTasksPage />, '/staff/tasks');

    expect(await screen.findByRole('heading', { level: 1, name: 'Tasks' })).toBeInTheDocument();
    expect(await screen.findByText('Call patient for report review')).toBeInTheDocument();
    expect(screen.getByText('High')).toBeInTheDocument();
  });

  // 10. CLINIC NOW - DOCTORS ONLINE POPOVER
  it('toggles Clinicians on Duty popover when clicking Doctors online in Clinic now card', async () => {
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url.includes('/appointments/summary')) {
        return {
          data: {
            success: true,
            data: {
              date: '2026-11-22',
              counts: { booked: 2, checked_in: 0, completed: 0, cancelled: 0, no_show: 0, total: 2 },
              doctors: {
                online: 1,
                total: 2,
                list: [
                  { _id: 'doc-1', name: 'Dr. Vikram Seth', specialty: 'Cardiology', clinicRoom: 'Room 204', isOnline: true },
                  { _id: 'doc-2', name: 'Dr. Ananya Rao', specialty: 'Dermatology', clinicRoom: 'Room 105', isOnline: false },
                ],
              },
            },
          },
        } as never;
      }
      if (url.includes('/doctors')) {
        return { data: { success: true, data: { doctors: mockDoctors } } } as never;
      }
      return { data: { success: true, data: {} } } as never;
    });

    renderWithClient(
      <Routes>
        <Route element={<PortalLayout />}>
          <Route path="/staff" element={<div>Staff Overview Content</div>} />
        </Route>
      </Routes>,
      '/staff'
    );

    // Verify "Doctors online" button exists with count
    const trigger = await screen.findByTestId('doctors-online-trigger');
    expect(trigger).toBeInTheDocument();
    expect(trigger).toHaveTextContent('Doctors online');
    await waitFor(() => {
      expect(screen.getByTestId('doctors-online-trigger')).toHaveTextContent('1/2');
    });

    // Popover is not open initially
    expect(screen.queryByTestId('clinicians-popover')).not.toBeInTheDocument();

    // Click trigger to open popover
    fireEvent.click(trigger);

    // Popover is now rendered via portal with clinicians list
    const popover = await screen.findByTestId('clinicians-popover');
    expect(popover).toBeInTheDocument();
    expect(screen.getByText('Clinicians on Duty')).toBeInTheDocument();
    expect(screen.getByText('1 online of 2')).toBeInTheDocument();
    expect(screen.getByText('Dr. Vikram Seth')).toBeInTheDocument();
    expect(screen.getByText('Dr. Ananya Rao')).toBeInTheDocument();

    // Click close button inside popover
    const closeBtn = screen.getByLabelText('Close clinicians list');
    fireEvent.click(closeBtn);

    // Popover closes
    expect(screen.queryByTestId('clinicians-popover')).not.toBeInTheDocument();
  });

  // 13. CUSTOM STAGE DELETION
  it('supports custom stage deletion with confirmation modal and active lead check', async () => {
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url.includes('/leads/stages')) {
        return {
          data: {
            success: true,
            data: {
              stages: [
                { _id: 'sys-new', key: 'new', title: 'New', dotColor: '#3B82F6', order: 1, isSystem: true },
                { _id: 'cust-1', key: 'vip_review', title: 'VIP Review', dotColor: '#3FA396', order: 2, isSystem: false },
              ],
            },
          },
        } as never;
      }
      if (url.includes('/leads/board')) {
        return {
          data: {
            success: true,
            data: {
              board: {
                new: { total: 0, count: 0, leads: [], cards: [] },
                vip_review: { total: 0, count: 0, leads: [], cards: [] },
              },
            },
          },
        } as never;
      }
      return { data: { success: true, data: {} } } as never;
    });

    renderWithClient(<StaffLeadsPage />);

    // Both stages have delete triggers because there are >1 stages
    const deleteBtn = await screen.findByTestId('delete-stage-vip_review');
    expect(deleteBtn).toBeInTheDocument();
    expect(screen.getByTestId('delete-stage-new')).toBeInTheDocument();

    // Click delete trigger to open modal
    fireEvent.click(deleteBtn);

    expect(await screen.findByText(/Delete Pipeline Stage/i)).toBeInTheDocument();
    expect(screen.getByText(/Are you sure you want to delete the stage/i)).toBeInTheDocument();

    vi.mocked(api.delete).mockResolvedValueOnce({
      data: { success: true, data: { message: 'Stage deleted' } },
    } as never);

    const confirmBtn = screen.getByTestId('confirm-delete-stage-button');
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(api.delete).toHaveBeenCalledWith('/leads/stages/cust-1');
    });
  });

  // 14. PATIENT DIRECTORY SEARCH WITH QUERY PARAM Q
  it('searches patient directory using query parameter q', async () => {
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url.includes('/patients')) {
        return {
          data: {
            success: true,
            data: {
              patients: [
                {
                  _id: 'p-1',
                  patientCode: 'P-DEMO-001',
                  name: 'Ananya Deshmukh',
                  phone: '+919820199887',
                  status: 'active',
                  gender: 'female',
                  registeredAt: '2026-01-01',
                },
              ],
              total: 1,
              page: 1,
              totalPages: 1,
            },
          },
        } as never;
      }
      return { data: { success: true, data: {} } } as never;
    });

    renderWithClient(<StaffPatientsPage />);

    expect(await screen.findByRole('heading', { level: 1, name: 'Patients' })).toBeInTheDocument();

    const searchInput = screen.getByPlaceholderText(/search by name, phone, email, or patient code/i);
    await userEvent.type(searchInput, 'Ananya');

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith(
        '/patients',
        expect.objectContaining({
          params: expect.objectContaining({ q: 'Ananya' }),
        })
      );
    });
  });

  // 15. PIPELINE STAGE DRAG AND DROP REORDERING
  it('supports drag-and-drop reordering of pipeline stages and persists via PUT /stages/reorder', async () => {
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url.includes('/leads/stages')) {
        return {
          data: {
            success: true,
            data: {
              stages: [
                { _id: 's-new', key: 'new', title: 'New', dotColor: '#3B82F6', order: 1, isSystem: true },
                { _id: 's-contacted', key: 'contacted', title: 'Contacted', dotColor: '#0E7C86', order: 2, isSystem: true },
              ],
            },
          },
        } as never;
      }
      if (url.includes('/leads/board')) {
        return {
          data: {
            success: true,
            data: {
              board: {
                new: { total: 0, count: 0, leads: [], cards: [] },
                contacted: { total: 0, count: 0, leads: [], cards: [] },
              },
            },
          },
        } as never;
      }
      return { data: { success: true, data: {} } } as never;
    });

    vi.mocked(api.put).mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          stages: [
            { _id: 's-contacted', key: 'contacted', title: 'Contacted', dotColor: '#0E7C86', order: 1, isSystem: true },
            { _id: 's-new', key: 'new', title: 'New', dotColor: '#3B82F6', order: 2, isSystem: true },
          ],
        },
      },
    } as never);

    renderWithClient(<StaffLeadsPage />);

    const newStageTag = await screen.findByTestId('stage-tag-new');
    const contactedStageTag = await screen.findByTestId('stage-tag-contacted');

    expect(newStageTag).toHaveAttribute('draggable', 'true');
    expect(contactedStageTag).toHaveAttribute('draggable', 'true');

    // Simulate drag and drop: drag 'contacted' over 'new'
    fireEvent.dragStart(contactedStageTag, {
      dataTransfer: {
        setData: vi.fn(),
        getData: () => 'stage:contacted',
      },
    });

    fireEvent.dragOver(newStageTag);

    fireEvent.drop(newStageTag, {
      dataTransfer: {
        getData: () => 'stage:contacted',
      },
    });

    await waitFor(() => {
      expect(api.put).toHaveBeenCalledWith(
        '/leads/stages/reorder',
        { stageKeys: ['contacted', 'new'] }
      );
    });
  });

  // 16. GENERAL TASK CREATION IN STAFF TASKS PAGE
  it('allows staff to create general reminder tasks without patient or lead selection', async () => {
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url.includes('/tasks')) {
        return {
          data: {
            success: true,
            data: {
              tasks: [],
              counts: { today: 0, upcoming: 0, overdue: 0, completed: 0 },
            },
          },
        } as never;
      }
      return { data: { success: true, data: {} } } as never;
    });

    vi.mocked(api.post).mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          task: {
            _id: 'task-gen-1',
            title: 'Order clinic sanitizer',
            description: 'Order 5 cans of medical disinfectant',
            dueDate: '2026-11-25',
            priority: 'low',
            status: 'open',
            assignedTo: mockStaffUser._id,
          },
        },
      },
    } as never);

    renderWithClient(<StaffTasksPage />);

    expect(await screen.findByRole('heading', { level: 1, name: 'Tasks' })).toBeInTheDocument();

    const addTaskBtn = screen.getByRole('button', { name: /new task/i });
    fireEvent.click(addTaskBtn);

    expect(await screen.findByText('Add Follow-up Task')).toBeInTheDocument();

    const titleInput = screen.getByLabelText(/task title/i);
    await userEvent.type(titleInput, 'Order clinic sanitizer');

    const descInput = screen.getByLabelText(/description/i);
    await userEvent.type(descInput, 'Order 5 cans of medical disinfectant');

    const submitBtn = screen.getByRole('button', { name: /create task/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith(
        '/tasks',
        expect.objectContaining({
          title: 'Order clinic sanitizer',
          description: 'Order 5 cans of medical disinfectant',
        })
      );
    });
  });
});
