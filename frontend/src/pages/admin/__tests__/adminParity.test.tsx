/**
 * Parity proof: the staff and admin overviews must resolve to the same fonts and colours.
 *
 * jsdom does not run Tailwind, so each element's classes are resolved here the way the
 * stylesheet would: theme tokens from index.css (@theme --color-*, --font-*), arbitrary
 * values such as text-[#0F292B], Tailwind's default type scale, and CSS inheritance for
 * colour and font properties. Staff pages still use hex values and admin pages use tokens;
 * both resolve to the same hex here, which is the point of the comparison.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, cleanup } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import MockAdapter from 'axios-mock-adapter';
import fs from 'fs';
import path from 'path';
import type { ReactElement } from 'react';

import { api } from '../../../lib/api';
import { getTodayKolkataString } from '../../../lib/date';
import * as AuthContextModule from '../../../auth/AuthContext';
import { ToastProvider } from '../../../components/ui/Toast';
import { PortalLayout } from '../../../layouts/PortalLayout';
import { StaffOverviewPage } from '../../staff/StaffOverviewPage';
import { AdminOverviewPage } from '../AdminOverviewPage';
import { AdminDoctorsPage } from '../AdminDoctorsPage';
import type { User } from '../../../types';

// ---------------------------------------------------------------------------
// Class resolver
// ---------------------------------------------------------------------------

const css = fs.readFileSync(path.resolve(__dirname, '../../../index.css'), 'utf-8');
const COLOR_TOKENS: Record<string, string> = {};
for (const m of css.matchAll(/--color-([a-z0-9-]+):\s*(#[0-9a-fA-F]{3,8})\s*;/g)) COLOR_TOKENS[m[1]] = m[2].toUpperCase();
const FONT_TOKENS: Record<string, string> = {};
for (const m of css.matchAll(/--font-([a-z-]+):\s*([^;]+);/g)) FONT_TOKENS[m[1]] = m[2].split(',')[0].replace(/"/g, '').trim();

const HEX_TO_TOKEN: Record<string, string> = {};
const ALIAS_TOKEN = /fixed|tint|inverse|lowest|bright|background|container/;
for (const [name, hex] of Object.entries(COLOR_TOKENS)) {
  if (!HEX_TO_TOKEN[hex] || (ALIAS_TOKEN.test(HEX_TO_TOKEN[hex]) && !ALIAS_TOKEN.test(name))) HEX_TO_TOKEN[hex] = name;
}

const FONT_SIZES: Record<string, string> = { xs: '12px', sm: '14px', base: '16px', lg: '18px', xl: '20px', '2xl': '24px', '3xl': '30px' };
const FONT_WEIGHTS: Record<string, string> = { light: '300', normal: '400', medium: '500', semibold: '600', bold: '700', extrabold: '800' };
const TRACKING: Record<string, string> = { tighter: '-0.05em', tight: '-0.025em', normal: '0em', wide: '0.025em', wider: '0.05em', widest: '0.1em' };

type Prop = 'color' | 'background' | 'fontFamily' | 'fontSize' | 'fontWeight' | 'letterSpacing' | 'textTransform' | 'focusRing';
type Resolved = Partial<Record<Prop, string>>;
const INHERITED: Prop[] = ['color', 'fontFamily', 'fontSize', 'fontWeight', 'letterSpacing', 'textTransform'];

function resolveColor(value: string): string {
  const arbitrary = value.match(/^\[(#[0-9a-fA-F]{3,8})\](\/\d+)?$/);
  if (arbitrary) return `${arbitrary[1].toUpperCase()}${arbitrary[2] || ''}`;
  const [name, alpha] = value.split('/');
  if (COLOR_TOKENS[name]) return `${COLOR_TOKENS[name]}${alpha ? `/${alpha}` : ''}`;
  return value; // Tailwind palette colour (white, teal-50/50, ...)
}

function describeColor(value: string | undefined): string {
  if (!value) return '—';
  const hex = value.split('/')[0];
  const token = HEX_TO_TOKEN[hex];
  return token ? `${value} (${token})` : value;
}

/** Resolves an element's own utility classes (no variants, except focus-visible rings). */
function ownStyles(el: Element): Resolved {
  const out: Resolved = {};
  const weights: string[] = [];
  for (const cls of (el.getAttribute('class') || '').split(/\s+/).filter(Boolean)) {
    if (cls.startsWith('focus-visible:ring-') && !/ring-(?:\d|offset)/.test(cls.slice(14))) {
      out.focusRing = resolveColor(cls.replace('focus-visible:ring-', ''));
      continue;
    }
    if (cls.includes(':')) continue;
    if (cls === 'uppercase' || cls === 'lowercase' || cls === 'capitalize') out.textTransform = cls;
    else if (cls.startsWith('tracking-') && TRACKING[cls.slice(9)]) out.letterSpacing = TRACKING[cls.slice(9)];
    else if (cls.startsWith('font-')) {
      const v = cls.slice(5);
      if (FONT_WEIGHTS[v]) weights.push(FONT_WEIGHTS[v]);
      else if (FONT_TOKENS[v]) out.fontFamily = `${FONT_TOKENS[v]} (${v})`;
    } else if (cls.startsWith('text-')) {
      const v = cls.slice(5);
      const px = v.match(/^\[(\d+px)\]$/);
      if (FONT_SIZES[v]) out.fontSize = FONT_SIZES[v];
      else if (px) out.fontSize = px[1];
      else if (!['left', 'right', 'center', 'justify'].includes(v)) out.color = resolveColor(v);
    } else if (cls.startsWith('bg-') && !cls.startsWith('bg-gradient') && !cls.startsWith('bg-clip')) {
      out.background = resolveColor(cls.slice(3));
    }
  }
  if (weights.length) out.fontWeight = [...new Set(weights)].join(' + ');
  return out;
}

/** Own styles plus inherited colour and font properties from the nearest ancestor that sets them. */
function computed(el: Element): Resolved {
  const out = ownStyles(el);
  let node = el.parentElement;
  while (node) {
    const own = ownStyles(node);
    for (const p of INHERITED) if (out[p] === undefined && own[p] !== undefined) out[p] = own[p];
    node = node.parentElement;
  }
  if (!out.fontFamily) out.fontFamily = `${FONT_TOKENS.sans} (browser default)`;
  if (!out.fontSize) out.fontSize = '16px';
  if (!out.fontWeight) out.fontWeight = '400';
  return out;
}

// ---------------------------------------------------------------------------
// Fixtures and render
// ---------------------------------------------------------------------------

const baseUser = {
  emailVerified: true,
  status: 'active' as const,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};
const staffUser: User = { ...baseUser, _id: 'staff-1', name: 'Priya Sharma', email: 'priya.sharma@example.com', role: 'staff' };
const adminUser: User = { ...baseUser, _id: 'admin-1', name: 'Anita Desai', email: 'anita.desai@example.com', role: 'admin' };

const ok = (data: unknown): [number, unknown] => [200, { success: true, data }];
const today = getTodayKolkataString();

let mockApi: MockAdapter;

beforeEach(() => {
  mockApi = new MockAdapter(api);
  mockApi.onGet('/appointments/summary').reply(
    ...ok({ date: today, counts: { booked: 3, checked_in: 1, in_consultation: 0, completed: 2, cancelled: 0, no_show: 0, total: 6 } })
  );
  mockApi.onGet(/^\/appointments\?/).reply(
    ...ok({
      appointments: [
        {
          _id: 'apt-1',
          appointmentCode: 'APT-P1',
          tokenNumber: 3,
          start: `${today}T05:00:00.000Z`,
          end: `${today}T05:15:00.000Z`,
          status: 'booked',
          patientId: { _id: 'pat-1', name: 'Aarav Sharma' },
          doctorId: { _id: 'doc-1', name: 'Dr. Rajesh Kulkarni', clinicRoom: 'Room 101' },
        },
      ],
    })
  );
  mockApi.onGet(/\/doctors\/admin\/list/).reply(
    ...ok({
      doctors: [
        {
          _id: 'doc-1',
          userId: { _id: 'u-1', name: 'Dr. Rajesh Kulkarni', email: 'rajesh.k@example.com' },
          specialty: 'Cardiology',
          approvalStatus: 'approved',
          isOnline: true,
          lastSeenAt: new Date().toISOString(),
        },
      ],
      pagination: { total: 1, page: 1, limit: 20, totalPages: 1 },
    })
  );
  mockApi.onGet('/doctors/admin/pending').reply(
    ...ok({
      doctors: [
        {
          _id: 'doc-p1',
          userId: { _id: 'u-2', name: 'Dr. Meera Iyer', email: 'meera.iyer@example.com' },
          specialty: 'Dermatology',
          registrationNo: 'REG-2019-44821',
          approvalStatus: 'pending',
        },
      ],
    })
  );
  mockApi.onGet('/doctors').reply(...ok({ doctors: [] }));
  mockApi.onGet(/\/tasks/).reply(...ok({ tasks: [], total: 0 }));
  mockApi.onGet(/\/notifications/).reply(...ok({ notifications: [], unreadCount: 0 }));
  mockApi.onGet(/\/(patients|leads)/).reply(...ok({ pagination: { total: 0, page: 1, limit: 1, totalPages: 0 } }));
  mockApi.onAny().reply(...ok({}));
});

afterEach(() => {
  cleanup();
  mockApi.restore();
  vi.restoreAllMocks();
});

function renderShell(user: User, route: string, page: ReactElement) {
  vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
    user,
    doctorProfile: null,
    isAuthenticated: true,
    isLoading: false,
    login: vi.fn(),
    demoLogin: vi.fn(),
    logout: vi.fn(),
    refreshUser: vi.fn(),
    setUser: vi.fn(),
  });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <MemoryRouter initialEntries={[route]}>
          <Routes>
            <Route element={<PortalLayout />}>
              <Route path={route} element={page} />
            </Route>
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>
  );
}

type Samples = Record<string, Element>;

function chipFor(label: string): Element {
  const match = screen
    .getAllByText(label)
    .map((n) => n.closest('span.rounded-full.border'))
    .find(Boolean);
  if (!match) throw new Error(`StatusChip "${label}" not found`);
  return match;
}

function shellSamples(container: HTMLElement, statTitle: string, primaryButton: string): Samples {
  const h1 = screen.getByRole('heading', { level: 1 });
  const titleSpan = screen.getByText(statTitle);
  const statCard = titleSpan.closest('a')!;
  return {
    Sidebar: screen.getByTestId('portal-sidebar'),
    'Active nav item': screen.getByTestId('portal-sidebar').querySelector('a[aria-current="page"]')!,
    H1: h1,
    Subtitle: h1.parentElement!.parentElement!.querySelector('p')!,
    'Body text': container.querySelector('main')!,
    Button: screen.getByRole('button', { name: primaryButton }),
    StatusChip: chipFor('Booked'),
    'Stat card title': titleSpan,
    'Stat card value': titleSpan.parentElement!.nextElementSibling!.querySelector('span')!,
    'Stat card surface': statCard.firstElementChild!,
    'Focus ring (nav item)': screen.getByTestId('portal-sidebar').querySelector('a[aria-current="page"]')!,
    'Focus ring (stat card)': statCard,
  };
}

const ROWS: Array<{ name: string; compare: Prop[] }> = [
  { name: 'Sidebar', compare: ['background', 'color', 'fontFamily'] },
  { name: 'Active nav item', compare: ['background', 'color', 'fontFamily', 'fontSize', 'fontWeight'] },
  { name: 'H1', compare: ['color', 'fontFamily', 'fontSize', 'fontWeight'] },
  { name: 'Subtitle', compare: ['color', 'fontFamily', 'fontSize', 'fontWeight'] },
  { name: 'Body text', compare: ['color', 'fontFamily', 'fontSize', 'fontWeight'] },
  { name: 'Table header', compare: ['color', 'fontFamily', 'fontSize', 'fontWeight', 'letterSpacing', 'textTransform'] },
  { name: 'Table header surface', compare: ['background'] },
  { name: 'Button', compare: ['background', 'color', 'fontFamily', 'focusRing'] },
  { name: 'StatusChip', compare: ['background', 'color', 'fontFamily', 'fontSize', 'fontWeight'] },
  { name: 'Stat card title', compare: ['color', 'fontFamily', 'fontSize', 'fontWeight', 'letterSpacing', 'textTransform'] },
  { name: 'Stat card value', compare: ['color', 'fontFamily', 'fontSize', 'fontWeight'] },
  { name: 'Stat card surface', compare: ['background'] },
  { name: 'Focus ring (nav item)', compare: ['focusRing'] },
  { name: 'Focus ring (stat card)', compare: ['focusRing'] },
];

function summarise(r: Resolved, props: Prop[]): string {
  return props
    .map((p) => {
      const v = r[p];
      return p === 'color' || p === 'background' || p === 'focusRing' ? describeColor(v) : v || '—';
    })
    .join(' · ');
}

describe('Staff and admin shell parity', () => {
  it('resolves the same fonts and colours for every shared element', async () => {
    // Staff overview
    const staff = renderShell(staffUser, '/staff', <StaffOverviewPage />);
    await screen.findByText('Aarav Sharma');
    const staffSamples = shellSamples(staff.container, 'Appointments Today', 'Register Walk-in');
    staffSamples['Table header'] = staff.container.querySelector('main thead th')!;
    staffSamples['Table header surface'] = staff.container.querySelector('main thead')!;
    const staffResolved = Object.fromEntries(Object.entries(staffSamples).map(([k, el]) => [k, computed(el)]));
    staff.unmount();

    // Admin overview
    const admin = renderShell(adminUser, '/admin', <AdminOverviewPage />);
    await waitFor(() => expect(screen.getByTestId('appointments-by-status')).toBeInTheDocument());
    await screen.findByText('Dr. Rajesh Kulkarni');
    // Primary button: staff "Register Walk-in" and admin "Approve" both use Button variant="primary"
    const adminSamples = shellSamples(admin.container, 'Appointments today', 'Approve Dr. Meera Iyer');
    admin.unmount();

    // The admin overview has no table; the admin doctors page provides the admin table header
    const adminDoctors = renderShell(adminUser, '/admin/doctors', <AdminDoctorsPage />);
    await screen.findByText('Dr. Rajesh Kulkarni');
    adminSamples['Table header'] = adminDoctors.container.querySelector('main thead th')!;
    adminSamples['Table header surface'] = adminDoctors.container.querySelector('main thead')!;
    const adminResolved = Object.fromEntries(Object.entries(adminSamples).map(([k, el]) => [k, computed(el)]));
    adminDoctors.unmount();

    const lines = [
      '| Element | Properties | Staff overview | Admin overview | Match |',
      '|---|---|---|---|---|',
    ];
    const mismatches: string[] = [];
    for (const { name, compare } of ROWS) {
      const s = staffResolved[name];
      const a = adminResolved[name];
      const same = compare.every((p) => s[p] === a[p]);
      if (!same) mismatches.push(name);
      lines.push(`| ${name} | ${compare.join(', ')} | ${summarise(s, compare)} | ${summarise(a, compare)} | ${same ? 'yes' : 'NO'} |`);
    }
    console.log(`\nPARITY TABLE\n${lines.join('\n')}\n`);

    expect(mismatches, `Parity differences: ${mismatches.join(', ')}`).toEqual([]);
  });
});
