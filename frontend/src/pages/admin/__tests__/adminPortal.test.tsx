import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import MockAdapter from 'axios-mock-adapter';
import fs from 'fs';
import path from 'path';
import type { ReactElement } from 'react';

import { api } from '../../../lib/api';
import * as AuthContextModule from '../../../auth/AuthContext';
import { ToastProvider } from '../../../components/ui/Toast';
import { AppRoutes } from '../../../routes';
import { AdminOverviewPage } from '../AdminOverviewPage';
import { AdminApprovalsPage } from '../AdminApprovalsPage';
import { AdminDoctorsPage, doctorActionsFor } from '../AdminDoctorsPage';
import { AdminUsersPage, SELF_ROLE_MESSAGE, validateUserForm } from '../AdminUsersPage';
import { AdminSettingsPage, validateSettings } from '../AdminSettingsPage';
import { AdminAuditLogPage, auditRangeParams } from '../AdminAuditLogPage';
import { AdminAppointmentsPage } from '../AdminPages';
import type { AdminDoctorItem, AdminUserItem, AuditLogItem, ClinicSettings, User, UserRole } from '../../../types';

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const NOW = Date.now();
const iso = (msAgo: number) => new Date(NOW - msAgo).toISOString();

const adminUser: User = {
  _id: 'admin-1',
  name: 'Anita Desai',
  email: 'anita.desai@example.com',
  role: 'admin',
  emailVerified: true,
  status: 'active',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const pendingDoctor: AdminDoctorItem = {
  _id: 'doc-p1',
  userId: {
    _id: 'u-d1',
    name: 'Dr. Meera Iyer',
    email: 'meera.iyer@example.com',
    phone: '+91 98200 11111',
    createdAt: '2026-11-30T05:00:00.000Z',
  },
  specialty: 'Dermatology',
  qualifications: ['MBBS', 'MD (Dermatology)'],
  registrationNo: 'REG-2019-44821',
  consultationFee: 900,
  approvalStatus: 'pending',
  isOnline: false,
  createdAt: '2026-11-30T05:00:00.000Z',
};

const onlineDoctor: AdminDoctorItem = {
  _id: 'doc-a1',
  userId: { _id: 'u-d2', name: 'Dr. Rajesh Kulkarni', email: 'rajesh.k@example.com' },
  specialty: 'Cardiology',
  consultationFee: 1200,
  clinicRoom: 'Room 101',
  approvalStatus: 'approved',
  isOnline: true,
  lastSeenAt: iso(30 * 1000),
};

const staleDoctor: AdminDoctorItem = {
  _id: 'doc-a2',
  userId: { _id: 'u-d3', name: 'Dr. Kavita Rao', email: 'kavita.rao@example.com' },
  specialty: 'Pediatrics',
  consultationFee: 700,
  clinicRoom: 'Room 104',
  approvalStatus: 'approved',
  isOnline: true,
  lastSeenAt: iso(10 * 60 * 1000),
};

const blockedDoctor: AdminDoctorItem = {
  _id: 'doc-b1',
  userId: { _id: 'u-d4', name: 'Dr. Sanjay Mehta', email: 'sanjay.mehta@example.com' },
  specialty: 'Orthopedics',
  approvalStatus: 'blocked',
  isOnline: false,
};

const users: AdminUserItem[] = [
  { _id: 'admin-1', name: 'Anita Desai', email: 'anita.desai@example.com', role: 'admin', status: 'active', emailVerified: true, createdAt: '2026-01-01T00:00:00.000Z' },
  { _id: 'staff-1', name: 'Priya Sharma', email: 'priya.sharma@example.com', phone: '+91 98200 22222', role: 'staff', status: 'active', emailVerified: true, createdAt: '2026-02-01T00:00:00.000Z' },
  { _id: 'staff-2', name: 'Rohan Das', email: 'rohan.das@example.com', role: 'staff', status: 'blocked', emailVerified: true, createdAt: '2026-03-01T00:00:00.000Z' },
];

const settings: ClinicSettings = {
  clinicName: 'MedConsults Clinic',
  address: '12 Hill Road, Bandra West, Mumbai',
  phone: '+91 22 4000 1234',
  email: 'hello@medconsults.example',
  workingHours: 'Mon to Sat, 9 AM to 7 PM',
  cancellationWindowHours: 4,
  maxBookingDaysAhead: 30,
};

const auditLogs: AuditLogItem[] = [
  {
    _id: 'log-1',
    actorId: { _id: 'admin-1', name: 'Anita Desai', email: 'anita.desai@example.com', role: 'admin' },
    action: 'DOCTOR_UNBLOCKED',
    entityType: 'DoctorProfile',
    entityId: 'doc-b1',
    ip: '10.0.0.5',
    meta: { reason: 'Registration verified', previousStatus: 'blocked' },
    at: '2026-12-01T06:30:00.000Z',
  },
  {
    _id: 'log-2',
    actorId: { _id: 'staff-1', name: 'Priya Sharma', email: 'priya.sharma@example.com', role: 'staff' },
    action: 'APPOINTMENT_CHECKED_IN',
    entityType: 'Appointment',
    entityId: 'apt-1',
    at: '2026-12-01T05:00:00.000Z',
  },
];

const pagination = (total: number) => ({ total, page: 1, limit: 20, totalPages: 1 });
const ok = (data: unknown): [number, unknown] => [200, { success: true, data }];
const fail = (status: number, code: string, message: string, fields?: Record<string, string>): [number, unknown] => [
  status,
  { success: false, error: { code, message, ...(fields ? { fields } : {}) } },
];

// ---------------------------------------------------------------------------
// Harness
// ---------------------------------------------------------------------------

let mockApi: MockAdapter;
let queryClient: QueryClient;

function mockAuth(user: User | null) {
  vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
    user,
    doctorProfile: null,
    isAuthenticated: Boolean(user),
    isLoading: false,
    login: vi.fn(),
    demoLogin: vi.fn(),
    logout: vi.fn(),
    refreshUser: vi.fn(),
    setUser: vi.fn(),
  });
}

function renderPage(ui: ReactElement, route = '/admin') {
  return render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <MemoryRouter initialEntries={[route]}>
          <Routes>
            <Route path="*" element={ui} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>
  );
}

/** Visible text with icon glyph names (e.g. "check_circle") removed. */
function visibleText(root: HTMLElement): string {
  const clone = root.cloneNode(true) as HTMLElement;
  clone.querySelectorAll('.material-symbols-outlined, [aria-hidden="true"], option, script, style').forEach((n) => n.remove());
  return clone.textContent || '';
}

const BANNED_PHRASES = [/\bLive\b/, /HIPAA/i, /DISHA/i, /MMC-certified/i, /tele-?consultation/i, /multi-city/i];
const RAW_ENUM = /\b[a-z]+_[a-z_]+\b|\b[A-Z]{2,}_[A-Z_]+\b/;

beforeEach(() => {
  mockApi = new MockAdapter(api);
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  mockAuth(adminUser);
});

afterEach(() => {
  mockApi.restore();
  vi.restoreAllMocks();
});

// ---------------------------------------------------------------------------
// Doctor approvals
// ---------------------------------------------------------------------------

describe('Admin doctor approvals', () => {
  it('shows a skeleton before data and never an empty state while loading', () => {
    mockApi.onGet('/doctors/admin/pending').reply(() => new Promise(() => {}));
    renderPage(<AdminApprovalsPage />);
    expect(screen.getByTestId('approvals-skeleton')).toBeInTheDocument();
    expect(screen.queryByText('No pending registrations')).not.toBeInTheDocument();
  });

  it('lists specialty, qualifications, registration, fee and submitted date', async () => {
    mockApi.onGet('/doctors/admin/pending').reply(...ok({ doctors: [pendingDoctor] }));
    renderPage(<AdminApprovalsPage />);

    const card = await screen.findByTestId('pending-doctor-card');
    expect(screen.getByRole('heading', { level: 1, name: 'Doctor approvals' })).toBeInTheDocument();
    expect(within(card).getByText('Dr. Meera Iyer')).toBeInTheDocument();
    expect(within(card).getByText('Dermatology')).toBeInTheDocument();
    expect(within(card).getByText('MBBS, MD (Dermatology)')).toBeInTheDocument();
    expect(within(card).getByText('REG-2019-44821')).toBeInTheDocument();
    expect(within(card).getByText('₹900')).toBeInTheDocument();
    expect(within(card).getByText('Submitted')).toBeInTheDocument();
    expect(within(card).getByText('Pending')).toBeInTheDocument();
  });

  it('approves with a trimmed optional reason and the list updates', async () => {
    const user = userEvent.setup();
    let pendingCalls = 0;
    mockApi.onGet('/doctors/admin/pending').reply(() => {
      pendingCalls += 1;
      return pendingCalls === 1 ? ok({ doctors: [pendingDoctor] }) : ok({ doctors: [] });
    });
    mockApi.onPost('/doctors/doc-p1/approve').reply(...ok({ message: 'Doctor approved successfully' }));

    renderPage(<AdminApprovalsPage />);
    await user.click(await screen.findByRole('button', { name: 'Approve Dr. Meera Iyer' }));

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Approve Dr. Meera Iyer?')).toBeInTheDocument();
    await user.type(within(dialog).getByLabelText(/Reason \(optional\)/), '   Documents verified   ');
    await user.click(within(dialog).getByRole('button', { name: 'Approve' }));

    await waitFor(() => expect(mockApi.history.post).toHaveLength(1));
    expect(JSON.parse(mockApi.history.post[0].data)).toEqual({ reason: 'Documents verified' });
    expect(await screen.findByText('No pending registrations')).toBeInTheDocument();
  });

  it('blocks without a reason by sending an empty body, and shows the API error on failure', async () => {
    const user = userEvent.setup();
    mockApi.onGet('/doctors/admin/pending').reply(...ok({ doctors: [pendingDoctor] }));
    mockApi.onPost('/doctors/doc-p1/block').reply(...fail(404, 'NOT_FOUND', 'Doctor profile not found'));

    renderPage(<AdminApprovalsPage />);
    await user.click(await screen.findByRole('button', { name: 'Block Dr. Meera Iyer' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Block' }));

    await waitFor(() => expect(mockApi.history.post).toHaveLength(1));
    expect(JSON.parse(mockApi.history.post[0].data)).toEqual({});
    expect(await screen.findByText('Doctor profile not found')).toBeInTheDocument();
    expect(screen.getByTestId('pending-doctor-card')).toBeInTheDocument();
  });

  it('refuses a reason longer than 500 characters without calling the API', async () => {
    const user = userEvent.setup();
    mockApi.onGet('/doctors/admin/pending').reply(...ok({ doctors: [pendingDoctor] }));
    renderPage(<AdminApprovalsPage />);

    await user.click(await screen.findByRole('button', { name: 'Block Dr. Meera Iyer' }));
    const dialog = await screen.findByRole('dialog');
    const field = within(dialog).getByLabelText(/Reason \(optional\)/);
    await user.click(field);
    await user.paste('x'.repeat(501));
    await user.click(within(dialog).getByRole('button', { name: 'Block' }));

    expect(within(dialog).getByText('Reason cannot exceed 500 characters.')).toBeInTheDocument();
    expect(mockApi.history.post).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// Doctors directory
// ---------------------------------------------------------------------------

describe('Admin doctors directory', () => {
  it('maps approval states to the allowed actions', () => {
    expect(doctorActionsFor('pending')).toEqual(['approve', 'block']);
    expect(doctorActionsFor('approved')).toEqual(['block']);
    expect(doctorActionsFor('blocked')).toEqual(['unblock']);
  });

  it('shows presence with the 2-minute heartbeat rule and sends the online filter to the API', async () => {
    const user = userEvent.setup();
    mockApi.onGet(/\/doctors\/admin\/list/).reply(...ok({ doctors: [onlineDoctor, staleDoctor], pagination: pagination(2) }));
    renderPage(<AdminDoctorsPage />, '/admin/doctors');

    const onlineRow = (await screen.findByText('Dr. Rajesh Kulkarni')).closest('tr')!;
    const staleRow = screen.getByText('Dr. Kavita Rao').closest('tr')!;
    expect(within(onlineRow).getByRole('img', { name: 'Online' })).toBeInTheDocument();
    expect(within(staleRow).getByRole('img', { name: 'Offline' })).toBeInTheDocument();
    expect(within(onlineRow).getByText('Approved')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Filter by presence'), 'true');
    await user.selectOptions(screen.getByLabelText('Filter by specialty'), 'Cardiology');
    await waitFor(() => {
      const last = mockApi.history.get[mockApi.history.get.length - 1].url || '';
      expect(last).toContain('online=true');
      expect(last).toContain('specialty=Cardiology');
    });
  });

  it('unblocks through the approve endpoint and explains that access is restored', async () => {
    const user = userEvent.setup();
    mockApi.onGet(/\/doctors\/admin\/list/).reply(...ok({ doctors: [blockedDoctor], pagination: pagination(1) }));
    mockApi.onPost('/doctors/doc-b1/approve').reply(...ok({ message: 'Doctor unblocked successfully and access restored.' }));
    renderPage(<AdminDoctorsPage />, '/admin/doctors');

    await user.click(await screen.findByRole('button', { name: 'More actions for Dr. Sanjay Mehta' }));
    await user.click(screen.getByRole('menuitem', { name: /Unblock/ }));

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/This restores access/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Unblock' }));

    await waitFor(() => expect(mockApi.history.post[0]?.url).toBe('/doctors/doc-b1/approve'));
    expect(await screen.findByText('Doctor unblocked')).toBeInTheDocument();
  });

  it('opens a drawer with details and schedule links and no clinical data', async () => {
    const user = userEvent.setup();
    mockApi.onGet(/\/doctors\/admin\/list/).reply(...ok({ doctors: [onlineDoctor], pagination: pagination(1) }));
    renderPage(<AdminDoctorsPage />, '/admin/doctors');

    await user.click(await screen.findByRole('button', { name: 'View' }));
    const drawer = await screen.findByTestId('doctor-drawer');
    expect(within(drawer).getByText('rajesh.k@example.com')).toBeInTheDocument();
    const links = within(drawer).getAllByRole('link').map((a) => a.getAttribute('href'));
    expect(links.some((h) => h?.startsWith('/admin/appointments?doctorId=doc-a1'))).toBe(true);
    expect(drawer.textContent).not.toMatch(/diagnosis|prescription|clinical note|visit reason/i);
  });
});

// ---------------------------------------------------------------------------
// Users
// ---------------------------------------------------------------------------

describe('Admin users', () => {
  beforeEach(() => {
    mockApi.onGet(/\/users\?/).reply(...ok({ users, pagination: pagination(users.length) }));
  });

  it('validates the user form like the API schema', () => {
    expect(validateUserForm({ name: 'A', email: 'bad', phone: '12', role: 'patient' as UserRole }, 'create')).toEqual({
      name: 'Name must be at least 2 characters.',
      email: 'Enter a valid email address.',
      phone: 'Phone must be at least 10 digits.',
      role: 'Choose staff or admin.',
    });
    expect(validateUserForm({ name: 'Neha Joshi', email: 'neha@example.com', phone: '', role: 'staff' }, 'create')).toEqual({});
  });

  it('sends role, status and search filters to the API', async () => {
    const user = userEvent.setup();
    renderPage(<AdminUsersPage />, '/admin/users');
    await screen.findByText('Priya Sharma');

    await user.selectOptions(screen.getByLabelText('Filter by role'), 'staff');
    await user.selectOptions(screen.getByLabelText('Filter by status'), 'blocked');
    await user.type(screen.getByLabelText('Search users'), 'rohan');

    await waitFor(() => {
      const last = mockApi.history.get[mockApi.history.get.length - 1].url || '';
      expect(last).toContain('role=staff');
      expect(last).toContain('status=blocked');
      expect(last).toContain('q=rohan');
    });
  });

  it('creates a team member and confirms the set-password email', async () => {
    const user = userEvent.setup();
    mockApi.onPost('/users').reply(201, { success: true, data: { user: { _id: 'new-1' } } });
    renderPage(<AdminUsersPage />, '/admin/users');
    await screen.findByText('Priya Sharma');

    await user.click(screen.getByRole('button', { name: 'Add team member' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Create user' }));
    expect(within(dialog).getByText('Name must be at least 2 characters.')).toBeInTheDocument();
    expect(mockApi.history.post).toHaveLength(0);

    await user.type(within(dialog).getByLabelText(/Full name/), 'Neha Joshi');
    await user.type(within(dialog).getByLabelText(/Email/), 'neha.joshi@example.com');
    await user.selectOptions(within(dialog).getByLabelText(/Role/), 'admin');
    await user.click(within(dialog).getByRole('button', { name: 'Create user' }));

    const confirmDialog = await screen.findByText('This person will have full access to the clinic admin console');
    expect(confirmDialog).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Create admin' }));

    await waitFor(() => expect(mockApi.history.post).toHaveLength(1));
    expect(JSON.parse(mockApi.history.post[0].data)).toEqual({ name: 'Neha Joshi', email: 'neha.joshi@example.com', role: 'admin' });
    expect(await screen.findByText(/set-password email has been sent to neha.joshi@example.com/)).toBeInTheDocument();
  });

  it('edits name, phone and role of another user', async () => {
    const user = userEvent.setup();
    mockApi.onPatch('/users/staff-1').reply(...ok({ user: users[1] }));
    renderPage(<AdminUsersPage />, '/admin/users');

    const row = (await screen.findByText('Priya Sharma')).closest('tr')!;
    await user.click(within(row).getByRole('button', { name: 'Edit' }));
    const dialog = await screen.findByRole('dialog');
    const name = within(dialog).getByLabelText(/Full name/);
    await user.clear(name);
    await user.type(name, 'Priya S. Sharma');
    await user.selectOptions(within(dialog).getByLabelText(/Role/), 'admin');
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(mockApi.history.patch).toHaveLength(1));
    expect(JSON.parse(mockApi.history.patch[0].data)).toEqual({
      name: 'Priya S. Sharma',
      phone: '+91 98200 22222',
      role: 'admin',
    });
  });

  it('locks your own role and shows CANNOT_SELF_DEMOTE from the API as a role error', async () => {
    const user = userEvent.setup();
    renderPage(<AdminUsersPage />, '/admin/users');

    const selfRow = (await screen.findByText('(you)')).closest('tr')!;
    await user.click(within(selfRow).getByRole('button', { name: 'Edit' }));
    let dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByLabelText(/Role/)).toBeDisabled();
    expect(within(dialog).getAllByText(SELF_ROLE_MESSAGE).length).toBeGreaterThan(0);
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    // A stale session where the API still refuses the demotion
    mockApi.onPatch('/users/staff-1').reply(...fail(400, 'CANNOT_SELF_DEMOTE', 'Admins cannot change their own role'));
    const row = screen.getByText('Priya Sharma').closest('tr')!;
    await user.click(within(row).getByRole('button', { name: 'Edit' }));
    dialog = await screen.findByRole('dialog');
    await user.selectOptions(within(dialog).getByLabelText(/Role/), 'admin');
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));
    expect(await within(dialog).findByText(SELF_ROLE_MESSAGE)).toBeInTheDocument();
  });

  it('does not let you block yourself and confirms block of others through ConfirmModal', async () => {
    const user = userEvent.setup();
    mockApi.onPost('/users/staff-1/block').reply(...ok({ message: 'User blocked' }));
    renderPage(<AdminUsersPage />, '/admin/users');

    await user.click(await screen.findByRole('button', { name: 'More actions for Anita Desai' }));
    expect(screen.getByRole('menuitem', { name: /Block \(not allowed for yourself\)/ })).toBeDisabled();
    await user.keyboard('{Escape}');

    await user.click(screen.getByRole('button', { name: 'More actions for Priya Sharma' }));
    await user.click(screen.getByRole('menuitem', { name: 'Block' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Block Priya Sharma?')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Block' }));
    await waitFor(() => expect(mockApi.history.post[0]?.url).toBe('/users/staff-1/block'));
    expect(await screen.findByText('User blocked')).toBeInTheDocument();
  });

  it('unblocks a blocked user', async () => {
    const user = userEvent.setup();
    mockApi.onPost('/users/staff-2/unblock').reply(...ok({ message: 'User unblocked' }));
    renderPage(<AdminUsersPage />, '/admin/users');

    await user.click(await screen.findByRole('button', { name: 'More actions for Rohan Das' }));
    await user.click(screen.getByRole('menuitem', { name: 'Unblock' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Unblock' }));
    await waitFor(() => expect(mockApi.history.post[0]?.url).toBe('/users/staff-2/unblock'));
  });
});

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

describe('Admin settings', () => {
  const validForm = {
    clinicName: 'MedConsults Clinic',
    address: 'Bandra West',
    phone: '+91 22 4000 1234',
    email: 'hello@medconsults.example',
    workingHours: 'Mon to Sat',
    cancellationWindowHours: '4',
    maxBookingDaysAhead: '30',
  };

  it('validates the cancellation window (0 to 48), booking days (1 to 90) and email', () => {
    expect(validateSettings(validForm)).toEqual({});
    expect(validateSettings({ ...validForm, cancellationWindowHours: '0', maxBookingDaysAhead: '1' })).toEqual({});
    expect(validateSettings({ ...validForm, cancellationWindowHours: '48', maxBookingDaysAhead: '90' })).toEqual({});
    const errors = validateSettings({ ...validForm, cancellationWindowHours: '49', maxBookingDaysAhead: '0', email: 'nope' });
    expect(errors.cancellationWindowHours).toBe('Enter a whole number of hours from 0 to 48.');
    expect(errors.maxBookingDaysAhead).toBe('Enter a whole number of days from 1 to 90.');
    expect(errors.email).toBe('Enter a valid clinic email address.');
    expect(validateSettings({ ...validForm, maxBookingDaysAhead: '91', cancellationWindowHours: '2.5' })).toMatchObject({
      maxBookingDaysAhead: expect.any(String),
      cancellationWindowHours: expect.any(String),
    });
  });

  it('shows field errors, then saves after confirmation', async () => {
    const user = userEvent.setup();
    mockApi.onGet('/settings').reply(...ok({ settings }));
    mockApi.onPut('/settings').reply((config) => ok({ settings: { ...settings, ...JSON.parse(config.data) } }));
    renderPage(<AdminSettingsPage />, '/admin/settings');

    const cancel = await screen.findByLabelText(/Cancellation window/);
    expect(screen.getByRole('button', { name: 'Save settings' })).toBeDisabled();

    await user.clear(cancel);
    await user.type(cancel, '49');
    expect(screen.getByText('Unsaved changes')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save settings' }));
    expect(screen.getByText('Enter a whole number of hours from 0 to 48.')).toBeInTheDocument();
    expect(mockApi.history.put).toHaveLength(0);

    await user.clear(cancel);
    await user.type(cancel, '12');
    await user.click(screen.getByRole('button', { name: 'Save settings' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Save clinic settings?')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(mockApi.history.put).toHaveLength(1));
    expect(JSON.parse(mockApi.history.put[0].data)).toMatchObject({ cancellationWindowHours: 12, maxBookingDaysAhead: 30 });
    expect(await screen.findByText('Settings saved')).toBeInTheDocument();
  });

  it('shows a skeleton before the settings load', () => {
    mockApi.onGet('/settings').reply(() => new Promise(() => {}));
    renderPage(<AdminSettingsPage />, '/admin/settings');
    expect(screen.getByTestId('settings-skeleton')).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// Audit log
// ---------------------------------------------------------------------------

describe('Admin audit log', () => {
  it('converts filter dates to Asia/Kolkata day bounds', () => {
    expect(auditRangeParams('2026-12-01', '2026-12-03')).toEqual({
      from: '2026-12-01T00:00:00.000+05:30',
      to: '2026-12-03T23:59:59.999+05:30',
    });
    expect(auditRangeParams('', '')).toEqual({});
  });

  it('shows readable action labels, sends filters and opens the detail drawer', async () => {
    const user = userEvent.setup();
    mockApi.onGet(/\/audit-logs/).reply(...ok({ auditLogs, pagination: pagination(2) }));
    renderPage(<AdminAuditLogPage />, '/admin/audit-log');

    const table = (await screen.findAllByRole('table'))[0];
    expect(within(table).getByText('Doctor unblocked')).toBeInTheDocument();
    expect(visibleText(table)).not.toMatch(RAW_ENUM);

    await user.selectOptions(screen.getByLabelText('Action'), 'DOCTOR_APPROVED');
    await user.selectOptions(screen.getByLabelText('Entity'), 'Appointment');
    await user.type(screen.getByLabelText('From'), '2026-12-01');
    await user.type(screen.getByLabelText('To'), '2026-12-03');
    await user.type(screen.getByLabelText('Actor'), 'anita');

    await waitFor(() => {
      const url = decodeURIComponent(mockApi.history.get[mockApi.history.get.length - 1].url || '');
      expect(url).toContain('action=DOCTOR_APPROVED');
      expect(url).toContain('entityType=Appointment');
      expect(url).toContain('from=2026-12-01T00:00:00.000+05:30');
      expect(url).toContain('to=2026-12-03T23:59:59.999+05:30');
      expect(url).toContain('actor=anita');
    });

    await user.click(screen.getByRole('button', { name: 'View details for Doctor unblocked' }));
    const drawer = await screen.findByTestId('audit-drawer');
    expect(within(drawer).getByText('Registration verified')).toBeInTheDocument();
    expect(within(drawer).getByText('10.0.0.5')).toBeInTheDocument();
    expect(visibleText(drawer)).not.toMatch(RAW_ENUM);
  });

  it('blocks a reversed date range without calling the API', async () => {
    const user = userEvent.setup();
    mockApi.onGet(/\/audit-logs/).reply(...ok({ auditLogs: [], pagination: pagination(0) }));
    renderPage(<AdminAuditLogPage />, '/admin/audit-log');
    await screen.findByText('No audit entries');

    // A To date alone is a valid filter and fetches once
    await user.type(screen.getByLabelText('To'), '2026-12-01');
    await waitFor(() => expect(mockApi.history.get[mockApi.history.get.length - 1].url).toContain('to='));
    const callsBefore = mockApi.history.get.length;

    // A From date after the To date is refused without another request
    await user.type(screen.getByLabelText('From'), '2026-12-05');
    expect((await screen.findAllByText('From date cannot be after To date.')).length).toBeGreaterThan(0);
    expect(mockApi.history.get.length).toBe(callsBefore);
  });
});

// ---------------------------------------------------------------------------
// Overview
// ---------------------------------------------------------------------------

describe('Admin overview', () => {
  beforeEach(() => {
    mockApi.onGet(/\/patients\?/).reply(...ok({ patients: [], pagination: pagination(128) }));
    mockApi.onGet(/\/leads\?/).reply(...ok({ leads: [], pagination: pagination(9) }));
    mockApi.onGet('/appointments/summary').reply(
      ...ok({ date: '2026-12-04', counts: { booked: 5, checked_in: 2, in_consultation: 1, completed: 4, cancelled: 1, no_show: 1, total: 14 } })
    );
    mockApi.onGet(/\/doctors\/admin\/list/).reply(...ok({ doctors: [onlineDoctor, staleDoctor], pagination: pagination(2) }));
    mockApi.onGet('/doctors/admin/pending').reply(...ok({ doctors: [pendingDoctor] }));
  });

  it('shows the stat cards, approvals, appointments by status and presence', async () => {
    renderPage(<AdminOverviewPage />);

    expect(screen.getByRole('heading', { level: 1, name: 'Overview' })).toBeInTheDocument();
    expect(await screen.findByText('128')).toBeInTheDocument();
    expect(await screen.findByText('1 of 2')).toBeInTheDocument();
    // Appears in the stat card and in the by-status summary
    expect(await screen.findAllByText('14')).toHaveLength(2);
    expect(await screen.findByText('9')).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Approve Dr. Meera Iyer' })).toBeInTheDocument();

    const byStatus = await screen.findByTestId('appointments-by-status');
    expect(within(byStatus).getByText('Checked In')).toBeInTheDocument();
    expect(within(byStatus).getByText('No Show')).toBeInTheDocument();

    const presence = screen.getByRole('list', { name: 'Doctor presence' });
    expect(within(presence).getAllByRole('img', { name: 'Online' })).toHaveLength(1);
    expect(within(presence).getAllByRole('img', { name: 'Offline' })).toHaveLength(1);
  });

  it('renders no raw enum text and no banned phrases on any admin page', async () => {
    mockApi.onGet(/\/users\?/).reply(...ok({ users, pagination: pagination(users.length) }));
    mockApi.onGet(/\/audit-logs/).reply(...ok({ auditLogs, pagination: pagination(2) }));
    mockApi.onGet('/settings').reply(...ok({ settings }));

    const pages: Array<[ReactElement, string, string]> = [
      [<AdminOverviewPage />, '/admin', 'Dr. Meera Iyer'],
      [<AdminApprovalsPage />, '/admin/approvals', 'REG-2019-44821'],
      [<AdminDoctorsPage />, '/admin/doctors', 'Dr. Kavita Rao'],
      [<AdminUsersPage />, '/admin/users', 'Rohan Das'],
      [<AdminAuditLogPage />, '/admin/audit-log', 'Doctor unblocked'],
      [<AdminSettingsPage />, '/admin/settings', 'Booking rules'],
    ];

    for (const [ui, route, marker] of pages) {
      const { container, unmount } = renderPage(ui, route);
      await screen.findAllByText(marker);
      const text = visibleText(container);
      expect(text, `raw enum text on ${route}`).not.toMatch(RAW_ENUM);
      for (const phrase of BANNED_PHRASES) {
        expect(text, `banned phrase ${phrase} on ${route}`).not.toMatch(phrase);
      }
      unmount();
    }
  });
});

// ---------------------------------------------------------------------------
// Appointments: visit reason never rendered for admin
// ---------------------------------------------------------------------------

describe('Admin appointments', () => {
  it('never renders the visit reason, even if a payload carries one', async () => {
    const today = new Date().toISOString().slice(0, 10);
    mockApi.onGet('/doctors').reply(...ok({ doctors: [] }));
    mockApi.onGet(/\/appointments/).reply(
      ...ok({
        appointments: [
          {
            _id: 'apt-1',
            appointmentCode: 'APT-ADMIN1',
            tokenNumber: 4,
            start: `${today}T04:00:00.000Z`,
            end: `${today}T04:15:00.000Z`,
            queueDate: today,
            status: 'booked',
            reason: 'Chest tightness for three days',
            patient: { _id: 'pat-1', name: 'Aarav Sharma', phone: '+919820112233', patientCode: 'PT-1001' },
            doctor: { _id: 'doc-a1', name: 'Dr. Rajesh Kulkarni', specialty: 'Cardiology', clinicRoom: 'Room 101' },
            patientId: 'pat-1',
            doctorId: 'doc-a1',
          },
        ],
        pagination: pagination(1),
      })
    );

    const { container } = renderPage(<AdminAppointmentsPage />, '/admin/appointments');
    expect(await screen.findByRole('heading', { level: 1, name: 'Appointments' })).toBeInTheDocument();
    await screen.findAllByText('Aarav Sharma');
    expect(container.textContent).not.toContain('Chest tightness for three days');
    expect(container.textContent).not.toMatch(/visit reason/i);
  });
});

// ---------------------------------------------------------------------------
// Route guards
// ---------------------------------------------------------------------------

function LocationProbe() {
  const location = useLocation();
  return <div data-testid="location">{location.pathname}</div>;
}

function renderApp(route: string) {
  return render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <MemoryRouter initialEntries={[route]}>
          <AppRoutes />
          <LocationProbe />
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>
  );
}

describe('Admin route guards', () => {
  beforeEach(() => {
    mockApi.onAny().reply(...ok({}));
  });

  const roleUser = (role: UserRole): User => ({ ...adminUser, _id: `${role}-x`, name: 'Test Person', role });

  it.each([
    ['patient', '/patient'],
    ['doctor', '/doctor'],
    ['staff', '/staff'],
  ] as Array<[UserRole, string]>)('redirects a %s away from /admin to %s', async (role, home) => {
    mockAuth(roleUser(role));
    renderApp('/admin/users');
    await waitFor(() => expect(screen.getByTestId('location').textContent).toBe(home));
  });

  it('redirects an anonymous visitor to sign in', async () => {
    mockAuth(null);
    renderApp('/admin');
    await waitFor(() => expect(screen.getByTestId('location').textContent).toBe('/sign-in'));
  });

  it('lets an admin open /admin', async () => {
    mockAuth(adminUser);
    renderApp('/admin');
    expect(await screen.findByRole('heading', { level: 1, name: 'Overview' })).toBeInTheDocument();
    expect(screen.getByTestId('location').textContent).toBe('/admin');
  });
});

// ---------------------------------------------------------------------------
// STYLE LOCK scan
// ---------------------------------------------------------------------------

describe('Admin STYLE LOCK', () => {
  const root = path.resolve(__dirname, '../../..');
  const adminDir = path.resolve(__dirname, '..');
  const files = [
    ...fs.readdirSync(adminDir).filter((f) => f.endsWith('.tsx')).map((f) => path.join(adminDir, f)),
    path.join(root, 'components/ui/PresenceDot.tsx'),
    path.join(root, 'components/ui/ErrorState.tsx'),
    path.join(root, 'components/ui/Table.tsx'),
    path.join(root, 'lib/useUnsavedChangesGuard.tsx'),
  ];

  const rules: Array<[string, RegExp]> = [
    ['hardcoded hex colour', /#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b/],
    ['rgb/hsl colour', /(?:rgb|rgba|hsl|hsla)\s*\(/],
    ['font-family declaration', /font-family\s*:|fontFamily/],
    ['arbitrary font class', /\bfont-\[/],
    ['direct icon library import', /from\s+['"](?:lucide-react|react-icons|@tabler|@heroicons|@mui\/icons)/],
    ['direct icon font usage', /material-symbols/],
  ];

  it.each(files.map((f) => [path.relative(root, f), f]))('%s uses tokens, shared icons and no hardcoded styles', (_name, file) => {
    const content = fs.readFileSync(file, 'utf-8');
    for (const [label, pattern] of rules) {
      expect(content, `${label} in ${file}`).not.toMatch(pattern);
    }
  });

  it('admin pages use StatusChip instead of one-off status colours', () => {
    const oneOffStatus = /\b(?:bg|text|border)-(?:emerald|green|red|rose|amber|yellow|orange|blue|slate|gray)-\d{2,3}/;
    for (const file of fs.readdirSync(adminDir).filter((f) => f.endsWith('.tsx'))) {
      const content = fs.readFileSync(path.join(adminDir, file), 'utf-8');
      expect(content, `one-off status style in ${file}`).not.toMatch(oneOffStatus);
    }
  });
});
