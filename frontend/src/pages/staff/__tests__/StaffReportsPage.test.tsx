import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor, fireEvent, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import MockAdapter from 'axios-mock-adapter';
import { api } from '../../../lib/api';
import { StaffReportsPage } from '../StaffReportsPage';
import { PortalLayout } from '../../../layouts/PortalLayout';
import * as AuthContextModule from '../../../auth/AuthContext';

// Real response shapes from backend/tests/reports.test.ts & reports.service.ts
const mockBackendSummary = {
  success: true,
  data: {
    period: { from: '2026-11-11T00:00:00.000Z', to: '2026-11-20T23:59:59.999Z' },
    previousPeriod: { from: '2026-11-01T00:00:00.000Z', to: '2026-11-10T23:59:59.999Z' },
    current: {
      totalLeads: 4,
      convertedLeads: 3,
      conversionRate: 75,
      totalAppointments: 4,
      noShows: 1,
      noShowRate: 25,
    },
    previous: {
      totalLeads: 2,
      convertedLeads: 1,
      conversionRate: 50,
      totalAppointments: 2,
      noShows: 1,
      noShowRate: 50,
    },
    change: {
      totalLeads: 2,
      convertedLeads: 2,
      conversionRate: 25,
      totalAppointments: 2,
      noShowRate: -25,
    },
  },
};

const mockBackendLeadsBySource = {
  success: true,
  data: {
    total: 4,
    sources: [
      { source: 'website', count: 2, percentage: 50 },
      { source: 'referral', count: 1, percentage: 25 },
      { source: 'phone', count: 1, percentage: 25 },
    ],
  },
};

const mockBackendFunnel = {
  success: true,
  data: {
    total: 4,
    stages: [
      { stage: 'new', count: 1, conversionRate: 25 },
      { stage: 'contacted', count: 1, conversionRate: 25 },
      { stage: 'consultation_booked', count: 1, conversionRate: 25 },
      { stage: 'closed', count: 1, conversionRate: 25 },
    ],
    funnel: [
      { stage: 'new', count: 1, conversionRate: 25 },
      { stage: 'contacted', count: 1, conversionRate: 25 },
      { stage: 'consultation_booked', count: 1, conversionRate: 25 },
      { stage: 'closed', count: 1, conversionRate: 25 },
    ],
  },
};

const mockEmptySummary = {
  success: true,
  data: {
    current: {
      totalLeads: 0,
      convertedLeads: 0,
      conversionRate: 0,
      totalAppointments: 0,
      noShows: 0,
      noShowRate: 0,
    },
    previous: {
      totalLeads: 0,
      convertedLeads: 0,
      conversionRate: 0,
      totalAppointments: 0,
      noShows: 0,
      noShowRate: 0,
    },
    change: {
      totalLeads: 0,
      conversionRate: 0,
      totalAppointments: 0,
      noShowRate: 0,
    },
  },
};

const mockEmptySources = {
  success: true,
  data: {
    total: 0,
    sources: [],
  },
};

const mockEmptyFunnel = {
  success: true,
  data: {
    total: 0,
    stages: [],
  },
};

function renderWithProviders(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        staleTime: Infinity,
      },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/staff/reports']}>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
}

describe('StaffReportsPage & RouteErrorBoundary Integration Tests', () => {
  let mockApi: MockAdapter;

  beforeEach(() => {
    mockApi = new MockAdapter(api);
  });

  afterEach(() => {
    mockApi.restore();
    vi.restoreAllMocks();
  });

  it('renders reports page successfully with real backend response shapes', async () => {
    mockApi.onGet(/\/reports\/summary/).reply(200, mockBackendSummary);
    mockApi.onGet(/\/reports\/leads-by-source/).reply(200, mockBackendLeadsBySource);
    mockApi.onGet(/\/reports\/funnel/).reply(200, mockBackendFunnel);

    renderWithProviders(<StaffReportsPage />);

    // Check headings
    expect(screen.getByRole('heading', { level: 1, name: 'Reports' })).toBeInTheDocument();

    // Check KPI stat cards
    await waitFor(() => {
      expect(screen.getByText('Total Leads')).toBeInTheDocument();
      expect(screen.getByText('Converted Leads')).toBeInTheDocument();
      expect(screen.getByText('75%')).toBeInTheDocument(); // Conversion rate
      expect(screen.getAllByText('25%').length).toBeGreaterThan(0); // No-show rate
    });

    // Check Leads by Source breakdown (present in both bar list and accessible text table)
    expect(screen.getByText('Leads by Source Channel')).toBeInTheDocument();
    expect(screen.getByText('4 Total')).toBeInTheDocument();
    expect(screen.getAllByText(/website/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/referral/i).length).toBeGreaterThanOrEqual(1);

    // Check Funnel breakdown
    expect(screen.getByText('Conversion Pipeline Funnel')).toBeInTheDocument();
    expect(screen.getByText(/1\.\s*new/i)).toBeInTheDocument();
    expect(screen.getByText(/4\.\s*closed/i)).toBeInTheDocument();

    // Check Accessible text table alternatives
    expect(screen.getByText('View raw data table')).toBeInTheDocument();
    expect(screen.getByText('View raw funnel table')).toBeInTheDocument();
  });

  it('renders graceful empty state when range has zero counts or empty arrays', async () => {
    mockApi.onGet(/\/reports\/summary/).reply(200, mockEmptySummary);
    mockApi.onGet(/\/reports\/leads-by-source/).reply(200, mockEmptySources);
    mockApi.onGet(/\/reports\/funnel/).reply(200, mockEmptyFunnel);

    renderWithProviders(<StaffReportsPage />);

    await waitFor(() => {
      expect(screen.getByText('No clinic activity recorded for this period')).toBeInTheDocument();
    });

    expect(screen.getByText('No lead intake data recorded in this period.')).toBeInTheDocument();
    expect(screen.getByText('No funnel progression events recorded in this period.')).toBeInTheDocument();
  });

  it('renders resilient error state on API failure with working retry button', async () => {
    let callCount = 0;
    mockApi.onGet(/\/reports\/summary/).reply(() => {
      callCount++;
      if (callCount === 1) {
        return [500, { success: false, error: { code: 'INTERNAL_ERROR', message: 'DB down' } }];
      }
      return [200, mockBackendSummary];
    });
    mockApi.onGet(/\/reports\/leads-by-source/).reply(200, mockBackendLeadsBySource);
    mockApi.onGet(/\/reports\/funnel/).reply(200, mockBackendFunnel);

    renderWithProviders(<StaffReportsPage />);

    await waitFor(() => {
      expect(screen.getByText('Unable to load reports telemetry')).toBeInTheDocument();
    });

    const retryBtn = screen.getByRole('button', { name: /try again/i });
    expect(retryBtn).toBeInTheDocument();

    // Click Try Again
    await userEvent.click(retryBtn);

    await waitFor(() => {
      expect(screen.getByText('Total Leads')).toBeInTheDocument();
      expect(screen.queryByText('Unable to load reports telemetry')).not.toBeInTheDocument();
    });
  });

  it('enforces 366-day maximum date range limit and inverted from > to validation', async () => {
    renderWithProviders(<StaffReportsPage />);

    const startDateInput = screen.getByLabelText('Start date');
    const endDateInput = screen.getByLabelText('End date');

    // 1. Inverted range (from > to)
    fireEvent.change(startDateInput, { target: { value: '2026-11-20' } });
    fireEvent.change(endDateInput, { target: { value: '2026-11-01' } });

    await waitFor(() => {
      expect(screen.getByText('From date cannot be after To date.')).toBeInTheDocument();
    });

    // 2. Exceeding 366 days (400 days)
    fireEvent.change(startDateInput, { target: { value: '2025-01-01' } });
    fireEvent.change(endDateInput, { target: { value: '2026-03-01' } });

    await waitFor(() => {
      expect(screen.getByText('Selected date range cannot exceed 366 days.')).toBeInTheDocument();
    });

    // 3. Quick range preset resets valid state
    const last30Btn = screen.getByRole('button', { name: 'Last 30 Days' });
    await userEvent.click(last30Btn);

    await waitFor(() => {
      expect(screen.queryByText('Selected date range cannot exceed 366 days.')).not.toBeInTheDocument();
    });
  });

  it('route-level error boundary keeps PortalLayout sidebar fully usable when child page throws an error', async () => {
    const mockStaffUser = {
      _id: 'staff-1',
      name: 'Pooja Sawant',
      email: 'staff@medconsults.example',
      role: 'staff' as const,
      emailVerified: true,
      status: 'active' as const,
      createdAt: '2026-11-20T00:00:00Z',
      updatedAt: '2026-11-20T00:00:00Z',
    };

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

    // Suppress console.error in test runner for expected caught error
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    function BrokenComponent(): React.ReactElement {
      throw new Error('Simulated crash in report component');
    }

    const queryClient = new QueryClient();

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/staff/broken']}>
          <Routes>
            <Route path="/staff" element={<PortalLayout />}>
              <Route path="broken" element={<BrokenComponent />} />
              <Route path="leads" element={<div>Leads Content</div>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    );

    // Verify error boundary caught the error in content area
    expect(screen.getByText('Unable to load page content')).toBeInTheDocument();
    expect(
      screen.getByText(/An unexpected error occurred while rendering this section/i)
    ).toBeInTheDocument();

    // Verify raw error text is NEVER rendered
    expect(screen.queryByText('Simulated crash in report component')).not.toBeInTheDocument();

    // Verify console logged ONLY error name and route
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      expect.stringContaining('Route error [Error] at')
    );

    // Verify sidebar remains completely usable with navigation items
    const sidebar = screen.getByTestId('portal-sidebar');
    expect(within(sidebar).getByText('Overview')).toBeInTheDocument();
    expect(within(sidebar).getByText('Leads')).toBeInTheDocument();
    expect(within(sidebar).getByText('Patients')).toBeInTheDocument();
    expect(screen.getByText('Appointments')).toBeInTheDocument();
    expect(screen.getByText('Tasks')).toBeInTheDocument();
    expect(screen.getByText('Reports')).toBeInTheDocument();
    expect(screen.getByText('Sign out')).toBeInTheDocument();

    // Verify retry button exists
    expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument();
  });
});
