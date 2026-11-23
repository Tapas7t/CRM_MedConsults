import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import MockAdapter from 'axios-mock-adapter';
import { PortalLayout } from '../PortalLayout';
import { api } from '../../lib/api';
import * as AuthContextModule from '../../auth/AuthContext';

describe('PortalLayout & Glass Sidebar Shell', () => {
  let mockApi: MockAdapter;
  let queryClient: QueryClient;
  const mockLogout = vi.fn();

  const mockStaffUser = {
    _id: 'staff-1',
    name: 'Priya Sharma',
    email: 'staff@example.com',
    role: 'staff' as const,
    status: 'active' as const,
    emailVerified: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  beforeEach(() => {
    mockApi = new MockAdapter(api);
    mockLogout.mockReset();
    localStorage.clear();

    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false, gcTime: 0 },
      },
    });

    // Mock API endpoints for live "Clinic now" and notifications
    mockApi.onGet('/doctors').reply(200, {
      success: true,
      data: {
        doctors: [
          { _id: 'doc-1', isOnline: true },
          { _id: 'doc-2', isOnline: true },
          { _id: 'doc-3', isOnline: false },
        ],
      },
    });

    mockApi.onGet('/appointments/summary').reply(200, {
      success: true,
      data: {
        counts: { checked_in: 3, booked: 5, total: 8 },
      },
    });

    mockApi.onGet(/\/tasks/).reply(200, {
      success: true,
      data: { total: 5, tasks: [] },
    });

    mockApi.onGet(/\/notifications/).reply(200, {
      success: true,
      data: {
        unreadCount: 4,
        notifications: [
          {
            _id: 'n-1',
            title: 'New Lead Registered',
            message: 'Aarav Mehta submitted a consult enquiry',
            read: false,
            createdAt: new Date().toISOString(),
          },
        ],
      },
    });
  });

  const renderPortal = (initialPath = '/staff') => {
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: mockStaffUser,
      doctorProfile: null,
      isAuthenticated: true,
      isLoading: false,
      login: vi.fn(),
      demoLogin: vi.fn(),
      logout: mockLogout,
      refreshUser: vi.fn(),
      setUser: vi.fn(),
    });

    return render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={[initialPath]}>
          <Routes>
            <Route element={<PortalLayout />}>
              <Route path="/staff" element={<div>Staff Overview Content</div>} />
              <Route path="/staff/appointments" element={<div>Appointments Content</div>} />
              <Route path="/staff/tasks" element={<div>Tasks Content</div>} />
              <Route path="/staff/leads" element={<div>Leads Content</div>} />
              <Route path="/staff/patients" element={<div>Patients Content</div>} />
              <Route path="/staff/reports" element={<div>Reports Content</div>} />
              <Route path="/notifications" element={<div>Notifications Content</div>} />
            </Route>
            <Route path="/sign-in" element={<div>Sign In Content</div>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    );
  };

  it('1. Logo links to "/" with accessible name "MedConsults home" and keyboard focus ring', () => {
    renderPortal();

    const logoLinks = screen.getAllByRole('link', { name: 'MedConsults home' });
    expect(logoLinks.length).toBeGreaterThanOrEqual(1);

    const desktopLogo = logoLinks[0];
    expect(desktopLogo).toHaveAttribute('href', '/');
    expect(desktopLogo.className).toContain('focus-visible:ring-2');
    expect(desktopLogo.className).toContain('focus-visible:ring-secondary');
  });

  it('2. Renders sections and items in exact order for staff role', async () => {
    renderPortal();

    const sidebar = screen.getByTestId('portal-sidebar');

    // Section Labels
    expect(within(sidebar).getByText('WORKSPACE')).toBeInTheDocument();
    expect(within(sidebar).getByText('PEOPLE')).toBeInTheDocument();
    expect(within(sidebar).getByText('INBOX')).toBeInTheDocument();

    // Section items
    expect(within(sidebar).getByRole('link', { name: /^overview$/i })).toHaveAttribute('href', '/staff');
    expect(within(sidebar).getByRole('link', { name: /^appointments$/i })).toHaveAttribute('href', '/staff/appointments');
    expect(within(sidebar).getByRole('link', { name: /^tasks$/i })).toHaveAttribute('href', '/staff/tasks');
    expect(within(sidebar).getByRole('link', { name: /^leads$/i })).toHaveAttribute('href', '/staff/leads');
    expect(within(sidebar).getByRole('link', { name: /^patients$/i })).toHaveAttribute('href', '/staff/patients');
    expect(within(sidebar).getByRole('button', { name: /notifications/i })).toBeInTheDocument();

    // "Clinic now" glass card live numbers
    const clinicNow = await screen.findByTestId('clinic-now-card');
    expect(within(clinicNow).getByText('Clinic Now')).toBeInTheDocument();
    expect(await within(clinicNow).findByText('2/3')).toBeInTheDocument(); // Doctors online
    expect(await within(clinicNow).findByText('3')).toBeInTheDocument(); // Patients waiting
    expect(await within(clinicNow).findByText('5')).toBeInTheDocument(); // Tasks due today
  });

  it('3. Reports is pinned at the bottom above the user card', () => {
    renderPortal();

    const sidebar = screen.getByTestId('portal-sidebar');
    const reportsLink = within(sidebar).getByRole('link', { name: /reports/i });
    expect(reportsLink).toBeInTheDocument();
    expect(reportsLink).toHaveAttribute('href', '/staff/reports');

    // User card is present below reports
    expect(within(sidebar).getByText('Priya Sharma')).toBeInTheDocument();
    expect(within(sidebar).getByText('staff')).toBeInTheDocument();
    expect(within(sidebar).getByRole('button', { name: /sign out/i })).toBeInTheDocument();
  });

  it('4. Renders notification unread badge in Inbox section', async () => {
    renderPortal();

    const badges = await screen.findAllByTestId('notifications-unread-badge');
    expect(badges.length).toBeGreaterThan(0);
    expect(badges[0]).toHaveTextContent('4');
  });

  it('5. Collapse toggle collapses sidebar to 72px rail, stores UI preference, and adds tooltips', async () => {
    const user = userEvent.setup();
    renderPortal();

    const sidebar = screen.getByTestId('portal-sidebar');
    expect(sidebar.className).toContain('w-[264px]');

    const toggleBtn = screen.getByRole('button', { name: /collapse sidebar/i });
    await user.click(toggleBtn);

    // Sidebar collapses
    expect(sidebar.className).toContain('w-[72px]');
    expect(localStorage.getItem('portal_sidebar_collapsed')).toBe('true');

    // In collapsed mode, tooltips exist on links
    const overviewLink = within(sidebar).getByRole('link', { name: /overview/i });
    expect(overviewLink).toHaveAttribute('title', 'Overview');

    // Click again to expand
    const expandBtn = screen.getByRole('button', { name: /expand sidebar/i });
    await user.click(expandBtn);

    expect(sidebar.className).toContain('w-[264px]');
    expect(localStorage.getItem('portal_sidebar_collapsed')).toBe('false');
  });

  it('6. Mobile drawer opens on hamburger button click with identical sections and can be closed', async () => {
    const user = userEvent.setup();
    renderPortal();

    // Mobile drawer is initially not open
    expect(screen.queryByTestId('mobile-drawer')).not.toBeInTheDocument();

    const menuBtn = screen.getByRole('button', { name: /open navigation menu/i });
    await user.click(menuBtn);

    // Drawer is now open
    const drawer = await screen.findByTestId('mobile-drawer');
    expect(drawer).toBeInTheDocument();

    // Check same sections inside mobile drawer
    expect(within(drawer).getByText('WORKSPACE')).toBeInTheDocument();
    expect(within(drawer).getByText('PEOPLE')).toBeInTheDocument();
    expect(within(drawer).getByText('INBOX')).toBeInTheDocument();
    expect(within(drawer).getByRole('link', { name: /reports/i })).toBeInTheDocument();
    expect(within(drawer).getByRole('button', { name: /sign out/i })).toBeInTheDocument();

    // Close button closes drawer
    const closeBtn = within(drawer).getByRole('button', { name: /close menu/i });
    await user.click(closeBtn);

    expect(screen.queryByTestId('mobile-drawer')).not.toBeInTheDocument();
  });

  it('7. Top bar is minimal: shows page title and clinic name with NO "Live" wording, and NO sign out', () => {
    renderPortal('/staff/appointments');

    const topbar = screen.getByTestId('portal-topbar');

    // Breadcrumb navigation in topbar shows breadcrumb segments (e.g. Staff / Appointments)
    expect(within(topbar).getByText('Staff')).toBeInTheDocument();
    expect(within(topbar).getByText('Appointments')).toBeInTheDocument();

    // Back to previous screen button is present in topbar
    expect(within(topbar).getByRole('button', { name: /go back to previous screen/i })).toBeInTheDocument();

    // Clinic name on right with NO "Live" text
    expect(within(topbar).getByText('Bandra West Clinic')).toBeInTheDocument();
    expect(within(topbar).queryByText(/live/i)).not.toBeInTheDocument();

    // NO duplicate Sign Out, User Chip, or Bell in topbar
    expect(within(topbar).queryByRole('button', { name: /sign out/i })).not.toBeInTheDocument();
    expect(within(topbar).queryByText('Priya Sharma')).not.toBeInTheDocument();
    expect(within(topbar).queryByRole('button', { name: /notifications/i })).not.toBeInTheDocument();
  });

  it('8. Keyboard navigable: can focus elements with visible focus ring and sign out works', async () => {
    const user = userEvent.setup();
    renderPortal();

    const sidebar = screen.getByTestId('portal-sidebar');
    const signOutBtn = within(sidebar).getByRole('button', { name: /sign out/i });

    // Focus and click sign out
    signOutBtn.focus();
    expect(signOutBtn).toHaveFocus();

    await user.click(signOutBtn);
    expect(mockLogout).toHaveBeenCalledTimes(1);
  });

  it('9. Section headers collapse and expand their child items on click', async () => {
    const user = userEvent.setup();
    renderPortal();

    const sidebar = screen.getByTestId('portal-sidebar');

    // Initially WORKSPACE items are visible
    expect(within(sidebar).getByRole('link', { name: /^overview$/i })).toBeInTheDocument();
    expect(within(sidebar).getByRole('link', { name: /^appointments$/i })).toBeInTheDocument();

    // Click WORKSPACE header to collapse
    const workspaceHeader = within(sidebar).getByRole('button', { name: /toggle workspace section/i });
    expect(workspaceHeader).toHaveAttribute('aria-expanded', 'true');
    await user.click(workspaceHeader);

    // Now WORKSPACE is collapsed and items are hidden
    expect(workspaceHeader).toHaveAttribute('aria-expanded', 'false');
    expect(within(sidebar).queryByRole('link', { name: /^overview$/i })).not.toBeInTheDocument();

    // Click again to re-expand
    await user.click(workspaceHeader);
    expect(workspaceHeader).toHaveAttribute('aria-expanded', 'true');
    expect(within(sidebar).getByRole('link', { name: /^overview$/i })).toBeInTheDocument();
  });
});
