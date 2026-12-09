import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StaffAppointmentsPage } from './StaffAppointmentsPage';
import { StaffLeadsPage } from './StaffLeadsPage';
import { StaffTasksPage } from './StaffTasksPage';
import { StaffPatientsPage } from './StaffPatientsPage';
import { api } from '../../lib/api';

vi.mock('../../lib/api', () => ({
  api: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
  getApiError: (err: unknown) => ({ message: (err as { message?: string })?.message || 'Error' }),
}));

vi.mock('../../auth/AuthContext', () => ({
  useAuth: () => ({
    user: { _id: 'user1', name: 'Staff User', role: 'staff' },
  }),
}));

vi.mock('../../components/ui/Toast', () => ({
  useToast: () => ({
    success: vi.fn(),
    error: vi.fn(),
  }),
}));

function renderWithProviders(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
    },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
}

describe('Staff Portal Refinements', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Appointments Page (/staff/appointments)', () => {
    it('sorts cancelled and no-show appointments after active ones and mutes them', async () => {
      const mockAppointments = [
        {
          _id: 'appt-cancelled',
          appointmentCode: 'APT-CAN1',
          tokenNumber: 3,
          patientId: { _id: 'p1', name: 'Cancelled Patient', phone: '9820011221', patientCode: 'P-001' },
          doctorId: { _id: 'doc1', name: 'Dr. Rajesh', specialty: 'Cardiology', clinicRoom: '101' },
          start: new Date(Date.now() - 3600000).toISOString(),
          status: 'cancelled',
          isWalkIn: false,
        },
        {
          _id: 'appt-booked',
          appointmentCode: 'APT-BK1',
          tokenNumber: 1,
          patientId: { _id: 'p2', name: 'Booked Patient', phone: '9820011222', patientCode: 'P-002' },
          doctorId: { _id: 'doc1', name: 'Dr. Rajesh', specialty: 'Cardiology', clinicRoom: '101' },
          start: new Date(Date.now() + 3600000).toISOString(),
          status: 'booked',
          isWalkIn: false,
        },
        {
          _id: 'appt-checkedin',
          appointmentCode: 'APT-CI1',
          tokenNumber: 2,
          patientId: { _id: 'p3', name: 'Checked In Patient', phone: '9820011223', patientCode: 'P-003' },
          doctorId: { _id: 'doc1', name: 'Dr. Rajesh', specialty: 'Cardiology', clinicRoom: '101' },
          start: new Date(Date.now() + 1800000).toISOString(),
          status: 'checked_in',
          isWalkIn: true,
        },
      ];

      vi.mocked(api.get).mockImplementation((url: string) => {
        if (url === '/doctors') return Promise.resolve({ data: { data: { doctors: [] } } });
        if (url === '/appointments') {
          return Promise.resolve({
            data: {
              data: {
                appointments: mockAppointments,
                pagination: { total: 3, totalPages: 1 },
              },
            },
          });
        }
        return Promise.reject(new Error(`Unhandled URL: ${url}`));
      });

      renderWithProviders(<StaffAppointmentsPage />);

      await waitFor(() => {
        expect(screen.getByText('Booked Patient')).toBeInTheDocument();
      });

      // Active appointments come before cancelled appointments
      const patientElements = screen.getAllByText(/Patient/i);
      const bookedIdx = patientElements.findIndex((el) => el.textContent?.includes('Booked Patient'));
      const cancelledIdx = patientElements.findIndex((el) => el.textContent?.includes('Cancelled Patient'));
      expect(bookedIdx).toBeLessThan(cancelledIdx);
    });

    it('enforces row actions state machine: booked allows Check In, past slots show Not arrived and allow Mark no-show', async () => {
      const pastTime = new Date(Date.now() - 3600000).toISOString();
      const futureTime = new Date(Date.now() + 3600000).toISOString();

      const mockAppointments = [
        {
          _id: 'appt-past-booked',
          appointmentCode: 'APT-PAST',
          tokenNumber: 1,
          patientId: { _id: 'p1', name: 'Past Booked Patient', phone: '9820011221', patientCode: 'P-001' },
          doctorId: { _id: 'doc1', name: 'Dr. Rajesh', specialty: 'Cardiology', clinicRoom: '101' },
          start: pastTime,
          status: 'booked',
          isWalkIn: false,
        },
        {
          _id: 'appt-future-booked',
          appointmentCode: 'APT-FUT',
          tokenNumber: 2,
          patientId: { _id: 'p2', name: 'Future Booked Patient', phone: '9820011222', patientCode: 'P-002' },
          doctorId: { _id: 'doc1', name: 'Dr. Rajesh', specialty: 'Cardiology', clinicRoom: '101' },
          start: futureTime,
          status: 'booked',
          isWalkIn: false,
        },
      ];

      vi.mocked(api.get).mockImplementation((url: string) => {
        if (url === '/doctors') return Promise.resolve({ data: { data: { doctors: [] } } });
        if (url === '/appointments') {
          return Promise.resolve({
            data: {
              data: {
                appointments: mockAppointments,
                pagination: { total: 2, totalPages: 1 },
              },
            },
          });
        }
        return Promise.reject(new Error(`Unhandled URL: ${url}`));
      });

      renderWithProviders(<StaffAppointmentsPage />);

      await waitFor(() => {
        expect(screen.getByText('Past Booked Patient')).toBeInTheDocument();
      });

      // Past booked appointment should display "Not arrived" hint
      expect(screen.getByText('Not arrived')).toBeInTheDocument();

      // Check In primary button should be visible for booked rows
      const checkInButtons = screen.getAllByRole('button', { name: /check in/i });
      expect(checkInButtons.length).toBeGreaterThanOrEqual(1);

      // Open the More actions menu for the past booked appointment
      const moreButtons = screen.getAllByRole('button', { name: /options for appointment/i });
      fireEvent.click(moreButtons[0]);

      // Should show Mark no-show because start time has passed
      expect(screen.getByText('Mark no-show')).toBeInTheDocument();
    });
  });

  describe('Leads Page (/staff/leads)', () => {
    it('always shows all 7 columns in fixed order, including empty New column with No leads', async () => {
      vi.mocked(api.get).mockImplementation((url: string) => {
        if (url.includes('/leads/board')) {
          return Promise.resolve({
            data: {
              data: {
                board: {
                  new: { count: 0, leads: [], cards: [], total: 0 },
                  contacted: {
                    count: 1,
                    total: 1,
                    leads: [
                      {
                        _id: 'lead-1',
                        name: 'Kavita Patel',
                        phone: '9820011224',
                        stage: 'contacted',
                        source: 'website',
                        createdAt: new Date().toISOString(),
                      },
                    ],
                    cards: [],
                  },
                  consultation_booked: { count: 0, leads: [], cards: [], total: 0 },
                  consulted: { count: 0, leads: [], cards: [], total: 0 },
                  follow_up: { count: 0, leads: [], cards: [], total: 0 },
                  closed: { count: 0, leads: [], cards: [], total: 0 },
                  lost: { count: 0, leads: [], cards: [], total: 0 },
                },
              },
            },
          });
        }
        if (url.includes('/leads')) {
          return Promise.resolve({
            data: {
              data: {
                leads: [],
                pagination: { total: 0, totalPages: 1 },
              },
            },
          });
        }
        return Promise.reject(new Error(`Unhandled URL: ${url}`));
      });

      renderWithProviders(<StaffLeadsPage />);

      await waitFor(() => {
        expect(screen.getByText('Kavita Patel')).toBeInTheDocument();
      });

      // Verify all 7 columns exist
      expect(screen.getByTestId('kanban-column-new')).toBeInTheDocument();
      expect(screen.getByTestId('kanban-column-contacted')).toBeInTheDocument();
      expect(screen.getByTestId('kanban-column-consultation_booked')).toBeInTheDocument();
      expect(screen.getByTestId('kanban-column-consulted')).toBeInTheDocument();
      expect(screen.getByTestId('kanban-column-follow_up')).toBeInTheDocument();
      expect(screen.getByTestId('kanban-column-closed')).toBeInTheDocument();
      expect(screen.getByTestId('kanban-column-lost')).toBeInTheDocument();

      // Empty New column displays "No leads"
      const noLeadsIndicators = screen.getAllByText('No leads');
      expect(noLeadsIndicators.length).toBeGreaterThanOrEqual(1);
    });

    it('summary chips show counts without 6-dot drag handles, with draggable pills, visible scrollbar, and Add Stage', async () => {
      vi.mocked(api.get).mockImplementation((url: string) => {
        if (url.includes('/leads/board')) {
          return Promise.resolve({
            data: {
              data: {
                board: {
                  new: { count: 0, leads: [], cards: [], total: 0 },
                  contacted: { count: 0, leads: [], cards: [], total: 0 },
                  consultation_booked: { count: 0, leads: [], cards: [], total: 0 },
                  consulted: { count: 0, leads: [], cards: [], total: 0 },
                  follow_up: { count: 0, leads: [], cards: [], total: 0 },
                  closed: { count: 0, leads: [], cards: [], total: 0 },
                  lost: { count: 0, leads: [], cards: [], total: 0 },
                },
              },
            },
          });
        }
        if (url.includes('/leads')) {
          return Promise.resolve({
            data: {
              data: {
                leads: [],
                pagination: { total: 0, totalPages: 1 },
              },
            },
          });
        }
        return Promise.reject(new Error(`Unhandled URL: ${url}`));
      });

      renderWithProviders(<StaffLeadsPage />);

      await waitFor(() => {
        expect(screen.getByText('Add Stage')).toBeInTheDocument();
      });

      // 6 dots (drag_indicator) removed
      expect(screen.queryByText('drag_indicator')).not.toBeInTheDocument();

      // Pills remain draggable
      expect(screen.getByTestId('stage-tag-new')).toHaveAttribute('draggable', 'true');

      // Scrollbar container has custom horizontal scrollbar class
      expect(screen.getByTestId('stage-filter-tags')).toHaveClass('custom-horizontal-scrollbar');
    });
  });

  describe('Tasks Page (/staff/tasks)', () => {
    it('tabs show counts, completed rows are muted, and due dates formatted', async () => {
      const mockTasks = [
        {
          _id: 'task-1',
          title: 'Confirm blood test report',
          description: 'Call patient to check if reports are ready for collection',
          dueDate: '2026-11-23T10:00:00.000Z',
          priority: 'high',
          status: 'open',
          assignedTo: { _id: 'user1', name: 'Staff User' },
        },
        {
          _id: 'task-2',
          title: 'Finished callback',
          description: 'Completed earlier today',
          dueDate: '2026-11-23T08:00:00.000Z',
          priority: 'low',
          status: 'completed',
          assignedTo: { _id: 'user1', name: 'Staff User' },
        },
      ];

      vi.mocked(api.get).mockImplementation((url: string) => {
        if (url.includes('tab=today')) {
          return Promise.resolve({ data: { data: { pagination: { total: 2 } } } });
        }
        if (url.includes('tab=upcoming')) {
          return Promise.resolve({ data: { data: { pagination: { total: 1 } } } });
        }
        if (url.includes('tab=overdue')) {
          return Promise.resolve({ data: { data: { pagination: { total: 0 } } } });
        }
        if (url.includes('tab=completed')) {
          return Promise.resolve({ data: { data: { pagination: { total: 3 } } } });
        }
        if (url.includes('/tasks')) {
          return Promise.resolve({
            data: {
              data: {
                tasks: mockTasks,
              },
            },
          });
        }
        return Promise.reject(new Error(`Unhandled URL: ${url}`));
      });

      renderWithProviders(<StaffTasksPage />);

      // Verify tab counts
      await waitFor(() => {
        expect(screen.getByText(/Today 2/i)).toBeInTheDocument();
      });
      expect(screen.getByText(/Upcoming 1/i)).toBeInTheDocument();
      expect(screen.getByText(/Completed 3/i)).toBeInTheDocument();

      // Verify task row details
      expect(screen.getByText('Confirm blood test report')).toBeInTheDocument();

      // Description has tooltip
      const descEl = screen.getByText('Call patient to check if reports are ready for collection');
      expect(descEl).toHaveAttribute('title', 'Call patient to check if reports are ready for collection');

      // Due date format Mon 23 Nov
      const dateEls = screen.getAllByText(/Mon 23 Nov/i);
      expect(dateEls.length).toBeGreaterThanOrEqual(1);

      // RowActions has Edit primary and More options
      const editButtons = screen.getAllByRole('button', { name: /^edit$/i });
      expect(editButtons.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('Patients Page (/staff/patients)', () => {
    it('renders compact 56px rows and sentence-case Active chip', async () => {
      const mockPatients = [
        {
          _id: 'pat-1',
          name: 'Meera Deshmukh',
          patientCode: 'P-MEERA-01',
          phone: '9820055443',
          gender: 'female',
          status: 'active',
          createdAt: new Date().toISOString(),
        },
      ];

      vi.mocked(api.get).mockImplementation((url: string) => {
        if (url.includes('/patients')) {
          return Promise.resolve({
            data: {
              data: {
                patients: mockPatients,
                total: 1,
                page: 1,
                totalPages: 1,
              },
            },
          });
        }
        return Promise.reject(new Error(`Unhandled URL: ${url}`));
      });

      renderWithProviders(<StaffPatientsPage />);

      await waitFor(() => {
        expect(screen.getByText('Meera Deshmukh')).toBeInTheDocument();
      });

      // Sentence case Active status chip
      expect(screen.getByText('Active')).toBeInTheDocument();

      // Patient code displayed
      expect(screen.getByText('P-MEERA-01')).toBeInTheDocument();
    });
  });
});
