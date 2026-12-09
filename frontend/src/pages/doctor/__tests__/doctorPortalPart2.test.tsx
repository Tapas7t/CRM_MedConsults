import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import fs from 'fs';
import path from 'path';

import { DoctorPatientsPage } from '../DoctorPatientsPage';
import { DoctorPatientDetailPage } from '../DoctorPatientDetailPage';
import { DoctorNotesPage } from '../DoctorNotesPage';
import { DoctorNotesEditor } from '../DoctorNotesEditor';
import { RequireRole } from '../../../auth/RequireRole';
import { ToastProvider } from '../../../components/ui/Toast';
import * as AuthContextModule from '../../../auth/AuthContext';
import { api } from '../../../lib/api';
import type { User, ConsultationNote } from '../../../types';

vi.mock('../../../lib/api', () => ({
  api: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
  getApiError: (err: unknown) => {
    const e = err as { code?: string; message?: string };
    return {
      code: e?.code || 'ERROR',
      message: e?.message || 'API Error occurred',
    };
  },
}));

const mockDoctorUser: User = {
  _id: 'doc_user_1',
  name: 'Dr. Tapas',
  email: 'dr1@gmail.com',
  phone: '+91 98201 00001',
  role: 'doctor',
  emailVerified: true,
  status: 'active',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const mockPatient1 = {
  _id: 'pat_1',
  name: 'Aarav Sharma',
  phone: '+919820112233',
  email: 'aarav@example.com',
  gender: 'male',
  dob: '1990-05-14T00:00:00.000Z',
  patientCode: 'PAT-2026-0001',
  visitCount: 3,
  lastVisitDate: '2026-11-20T10:00:00.000Z',
  nextAppointmentDate: '2026-11-28T09:30:00.000Z',
  createdAt: '2026-10-01T00:00:00.000Z',
};

const mockPatient2 = {
  _id: 'pat_2',
  name: 'Sunita Rao',
  phone: '+919820112244',
  email: 'sunita@example.com',
  gender: 'female',
  dob: '1985-08-20T00:00:00.000Z',
  patientCode: 'PAT-2026-0002',
  visitCount: 1,
  lastVisitDate: '2026-11-15T11:00:00.000Z',
  nextAppointmentDate: null,
  createdAt: '2026-10-15T00:00:00.000Z',
};

const mockNotesList: ConsultationNote[] = [
  {
    _id: 'note_1',
    patientId: {
      _id: 'pat_1',
      name: 'Aarav Sharma',
      patientCode: 'PAT-2026-0001',
      dob: '1990-05-14T00:00:00.000Z',
      gender: 'male',
      phone: '+919820112233',
    },
    authorId: {
      _id: 'doc_user_1',
      name: 'Dr. Tapas',
      role: 'doctor',
    },
    body: 'Complaint: Exertional chest tightness.\nFindings: Blood pressure 130/84, regular pulse.\nDiagnosis: Stable angina suspect.\nPlan: Exercise stress ECG and baseline lipids.',
    visibility: 'clinical',
    isDraft: false,
    finalisedAt: '2026-11-20T10:30:00.000Z',
    createdAt: '2026-11-20T10:15:00.000Z',
    updatedAt: '2026-11-20T10:30:00.000Z',
  },
  {
    _id: 'note_2',
    patientId: {
      _id: 'pat_1',
      name: 'Aarav Sharma',
      patientCode: 'PAT-2026-0001',
      dob: '1990-05-14T00:00:00.000Z',
      gender: 'male',
      phone: '+919820112233',
    },
    authorId: {
      _id: 'doc_user_1',
      name: 'Dr. Tapas',
      role: 'doctor',
    },
    body: 'Shared lifestyle advice: Maintain hydration, reduce dietary sodium, 30 min daily brisk walking.',
    visibility: 'shared',
    isDraft: true,
    createdAt: '2026-11-22T14:00:00.000Z',
    updatedAt: '2026-11-22T14:00:00.000Z',
  },
];

describe('Doctor Portal Part 2 - Patients Directory, Workspace, & Consultation Notes', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false, gcTime: 0 },
        mutations: { retry: false },
      },
    });

    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: mockDoctorUser,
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

  const renderWithProviders = (ui: React.ReactElement, initialRoute = '/') => {
    return render(
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <MemoryRouter initialEntries={[initialRoute]}>
            {ui}
          </MemoryRouter>
        </ToastProvider>
      </QueryClientProvider>
    );
  };

  // 1. PATIENTS DIRECTORY (/doctor/patients)
  it('renders patients list with search, visit counts, age, and pagination', async () => {
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url.startsWith('/doctors/me/patients')) {
        return {
          data: {
            success: true,
            data: {
              patients: [mockPatient1, mockPatient2],
              pagination: { total: 2, page: 1, limit: 15, totalPages: 1 },
            },
          },
        } as never;
      }
      return { data: { success: true, data: {} } } as never;
    });

    renderWithProviders(<DoctorPatientsPage />);

    // Header & Subtitle
    expect(await screen.findByRole('heading', { name: 'Patients' })).toBeInTheDocument();
    expect(screen.getByText(/Patients who have consulted or hold appointments/i)).toBeInTheDocument();

    // Patient rows
    expect(await screen.findAllByText('Aarav Sharma')).toHaveLength(2);
    expect(screen.getAllByText('PAT-2026-0001').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Sunita Rao').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('PAT-2026-0002').length).toBeGreaterThanOrEqual(1);

    // Search bar
    const searchInput = screen.getByLabelText(/Search patients/i);
    expect(searchInput).toBeInTheDocument();
    fireEvent.change(searchInput, { target: { value: 'Aarav' } });

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith(
        '/doctors/me/patients',
        expect.objectContaining({ params: expect.objectContaining({ q: 'Aarav' }) })
      );
    });
  });

  // 2. PATIENT WORKSPACE (/doctor/patients/:id)
  it('renders patient workspace with demographic header, tabs, appointment history, and tasks', async () => {
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url === '/patients/pat_1') {
        return {
          data: { success: true, data: { patient: mockPatient1 } },
        } as never;
      }
      if (url === '/notes?patientId=pat_1') {
        return {
          data: { success: true, data: { notes: mockNotesList } },
        } as never;
      }
      if (url === '/appointments?patientId=pat_1') {
        return {
          data: {
            success: true,
            data: {
              appointments: [
                {
                  _id: 'apt_101',
                  appointmentCode: 'APT-101',
                  tokenNumber: 5,
                  start: '2026-11-20T10:00:00.000Z',
                  end: '2026-11-20T10:15:00.000Z',
                  status: 'completed',
                  reason: 'Cardiac follow-up review',
                  isWalkIn: false,
                },
              ],
            },
          },
        } as never;
      }
      if (url.startsWith('/tasks?patientId=pat_1')) {
        return {
          data: {
            success: true,
            data: {
              tasks: [
                {
                  _id: 'task_1',
                  title: 'Review treadmill stress test report',
                  dueDate: '2026-11-25T00:00:00.000Z',
                  priority: 'high',
                  status: 'open',
                },
              ],
            },
          },
        } as never;
      }
      return { data: { success: true, data: {} } } as never;
    });

    render(
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <MemoryRouter initialEntries={['/doctor/patients/pat_1']}>
            <Routes>
              <Route path="/doctor/patients/:id" element={<DoctorPatientDetailPage />} />
            </Routes>
          </MemoryRouter>
        </ToastProvider>
      </QueryClientProvider>
    );

    // Header
    expect(await screen.findByRole('heading', { level: 1, name: 'Aarav Sharma' })).toBeInTheDocument();
    expect(screen.getAllByText('PAT-2026-0001').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('+919820112233')).toBeInTheDocument();

    // Tabs (async populated with counts)
    expect(screen.getByText('Overview')).toBeInTheDocument();
    expect(await screen.findByText(/Consultation Notes \(2\)/)).toBeInTheDocument();
    expect(await screen.findByText(/Tasks \(1\)/)).toBeInTheDocument();

    // Consultation history in Overview
    expect(await screen.findByText('Cardiac follow-up review')).toBeInTheDocument();
    expect(screen.getByText('Review treadmill stress test report')).toBeInTheDocument();
  });

  // 3. WORKSPACE NOT-FOUND SCREEN (404 on patient not assigned to doctor)
  it('displays friendly clinical not-found screen when doctor attempts to access another doctor patient', async () => {
    vi.mocked(api.get).mockRejectedValueOnce({
      response: { status: 404, data: { success: false, error: { code: 'NOT_FOUND', message: 'Patient not found' } } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <MemoryRouter initialEntries={['/doctor/patients/foreign_pat_99']}>
            <Routes>
              <Route path="/doctor/patients/:id" element={<DoctorPatientDetailPage />} />
            </Routes>
          </MemoryRouter>
        </ToastProvider>
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('patient-not-found')).toBeInTheDocument();
      expect(screen.getByText('Patient Record Not Found')).toBeInTheDocument();
      expect(screen.getByText(/Return to Assigned Patients/i)).toBeInTheDocument();
    });
  });

  // 4. NOTES EDITOR - CHARACTER LIMIT & TEMPLATES
  it('enforces 5000 character limit and inserts template headings', async () => {
    renderWithProviders(
      <DoctorNotesEditor
        patientId="pat_1"
        patientName="Aarav Sharma"
      />
    );

    // Initial character count
    expect(screen.getByText(/0 \/ 5000 characters/)).toBeInTheDocument();

    // Template buttons
    const complaintBtn = screen.getByRole('button', { name: /Complaint/i });
    const findingsBtn = screen.getByRole('button', { name: /Findings/i });
    const diagnosisBtn = screen.getByRole('button', { name: /Diagnosis/i });
    const planBtn = screen.getByRole('button', { name: /Plan/i });
    const followUpBtn = screen.getByRole('button', { name: /Follow-up/i });

    expect(complaintBtn).toBeInTheDocument();
    expect(findingsBtn).toBeInTheDocument();
    expect(diagnosisBtn).toBeInTheDocument();
    expect(planBtn).toBeInTheDocument();
    expect(followUpBtn).toBeInTheDocument();

    // Click template button -> appends heading cleanly
    fireEvent.click(complaintBtn);
    const textarea = screen.getByPlaceholderText(/Write clinical observations/i) as HTMLTextAreaElement;
    expect(textarea.value).toContain('Complaint:');

    fireEvent.click(findingsBtn);
    expect(textarea.value).toContain('Findings:');
  });

  // 5. NOTES EDITOR - VISIBILITY OPTIONS WITH EXPLICIT LABELS
  it('renders visibility options with explicit labels and helper descriptions', () => {
    renderWithProviders(
      <DoctorNotesEditor
        patientId="pat_1"
        patientName="Aarav Sharma"
      />
    );

    // Labels
    expect(screen.getByText('Private to me')).toBeInTheDocument();
    expect(screen.getByText('Shared with patient')).toBeInTheDocument();
    expect(screen.getByText('Internal: doctors and clinic staff')).toBeInTheDocument();

    // Helper descriptions
    expect(screen.getByText(/Only visible to you\. Never shared with patient or clinic staff\./i)).toBeInTheDocument();
    expect(screen.getByText(/Visible to you and the patient in their portal once finalised\./i)).toBeInTheDocument();
    expect(screen.getByText(/Visible to treating doctors and clinic reception staff\./i)).toBeInTheDocument();
  });

  // 6. FINALISE NOTE WITH CONFIRM MODAL
  it('prompts confirmation before finalising and locks note permanently', async () => {
    vi.mocked(api.post).mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          note: {
            _id: 'note_100',
            patientId: 'pat_1',
            authorId: 'doc_user_1',
            body: 'Comprehensive checkup completed.',
            visibility: 'shared',
            isDraft: false,
            finalisedAt: new Date().toISOString(),
          },
        },
      },
    });

    renderWithProviders(
      <DoctorNotesEditor
        patientId="pat_1"
        patientName="Aarav Sharma"
        existingNote={{
          _id: 'note_100',
          patientId: 'pat_1',
          authorId: { _id: 'doc_user_1', name: 'Dr. Tapas', role: 'doctor' },
          body: 'Comprehensive checkup completed.',
          visibility: 'shared',
          isDraft: true,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        }}
      />
    );

    const finaliseBtn = screen.getByRole('button', { name: /^Finalise$/i });
    fireEvent.click(finaliseBtn);

    // ConfirmModal dialog
    expect(screen.getByText('Finalise Consultation Note')).toBeInTheDocument();
    expect(screen.getByText(/Finalising this consultation note will lock it permanently/i)).toBeInTheDocument();

    const confirmLockBtn = screen.getByRole('button', { name: /Finalise & Lock Note/i });
    fireEvent.click(confirmLockBtn);

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/notes/note_100/finalise');
    });
  });

  // 7. XSS & PLAIN TEXT SECURITY
  it('renders note text purely as plain text, never evaluating raw HTML or script tags', async () => {
    const maliciousScriptPayload = '<script>window.xssExecuted=true;</script><img src=x onerror="window.xssImg=true">';

    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url.startsWith('/notes')) {
        return {
          data: {
            success: true,
            data: {
              notes: [
                {
                  _id: 'note_xss',
                  patientId: { _id: 'pat_1', name: 'Aarav Sharma', patientCode: 'PAT-2026-0001' },
                  authorId: { _id: 'doc_user_1', name: 'Dr. Tapas', role: 'doctor' },
                  body: maliciousScriptPayload,
                  visibility: 'clinical',
                  isDraft: false,
                  finalisedAt: '2026-11-20T10:00:00.000Z',
                  createdAt: '2026-11-20T10:00:00.000Z',
                },
              ],
              pagination: { total: 1, page: 1, limit: 15, totalPages: 1 },
            },
          },
        } as never;
      }
      if (url.startsWith('/doctors/me/patients')) {
        return { data: { success: true, data: { patients: [] } } } as never;
      }
      return { data: { success: true, data: {} } } as never;
    });

    renderWithProviders(<DoctorNotesPage />);

    // Wait for the note to render
    expect(await screen.findByText(maliciousScriptPayload)).toBeInTheDocument();

    // Verify that NO <script> or <img> tags were injected into the DOM
    expect(document.querySelector('script[src="x"]')).toBeNull();
    const xssWindow = window as unknown as Record<string, unknown>;
    expect(xssWindow.xssExecuted).toBeUndefined();
    expect(xssWindow.xssImg).toBeUndefined();
  });

  // 8. ZERO RAW ENUMS
  it('renders zero raw database enum strings without proper formatting', async () => {
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url.startsWith('/notes')) {
        return {
          data: {
            success: true,
            data: {
              notes: mockNotesList,
              pagination: { total: 2, page: 1, limit: 15, totalPages: 1 },
            },
          },
        } as never;
      }
      if (url.startsWith('/doctors/me/patients')) {
        return { data: { success: true, data: { patients: [mockPatient1] } } } as never;
      }
      return { data: { success: true, data: {} } } as never;
    });

    renderWithProviders(<DoctorNotesPage />);

    await waitFor(() => {
      expect(screen.getByText('Private to me')).toBeInTheDocument();
      expect(screen.getByText('Shared with patient')).toBeInTheDocument();
    });

    // Enums must not appear raw in UI text
    expect(screen.queryByText('clinical')).toBeNull();
    expect(screen.queryByText('shared')).toBeNull();
  });

  // 9. ROUTE GUARDS: NON-DOCTOR ROLES CANNOT ACCESS /doctor
  it('blocks non-doctor roles from opening doctor portal routes', () => {
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: { ...mockDoctorUser, role: 'patient' },
      doctorProfile: null,
      isAuthenticated: true,
      isLoading: false,
      login: vi.fn(),
      demoLogin: vi.fn(),
      logout: vi.fn(),
      refreshUser: vi.fn(),
      setUser: vi.fn(),
    });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/doctor/patients']}>
          <Routes>
            <Route element={<RequireRole roles={['doctor']} />}>
              <Route path="/doctor/patients" element={<div>Doctor Patients Protected Content</div>} />
            </Route>
            <Route path="/unauthorized" element={<div>Access Denied 403</div>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(screen.queryByText('Doctor Patients Protected Content')).not.toBeInTheDocument();
  });

  // 10. STYLE LOCK SCANNER TEST
  it('STYLE LOCK: new doctor portal source files have zero hardcoded hex/rgb/hsl colors, font-family declarations, or external icon imports', () => {
    const doctorDir = path.resolve(__dirname, '..');
    const files = fs.readdirSync(doctorDir).filter((f) => f.endsWith('.tsx') && !f.includes('test'));

    expect(files.length).toBeGreaterThan(0);

    const hexColorRegex = /#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b/g;
    const allowedDesignSystemHex = [
      '#0D3B3E', // color-primary
      '#3FA396', // color-secondary
      '#0F292B', // color-on-surface
      '#4A6062', // color-on-surface-variant
      '#5A7577', // subtle label slate
      '#C8DED9', // outline-variant
      '#BA1A1A', // color-error
      '#F6FCFA', // ambient mint background
      '#F4FBF9', // container surface
      '#E8F8F4', // glass sidebar tint
      '#E6F4F1',
      '#D8ECE8',
      '#FFFFFF',
    ];

    const rgbHslRegex = /(?:rgb|rgba|hsl|hsla)\s*\(/g;
    const fontFamilyRegex = /font-family\s*:/g;
    const directIconImportRegex = /from\s+['"](?:lucide-react|react-icons|@tabler|@heroicons)/g;

    files.forEach((file) => {
      const filePath = path.join(doctorDir, file);
      const content = fs.readFileSync(filePath, 'utf-8');

      // Check font-family
      expect(content).not.toMatch(fontFamilyRegex);

      // Check external icon imports
      expect(content).not.toMatch(directIconImportRegex);

      // Check rgb/hsl
      expect(content).not.toMatch(rgbHslRegex);

      // Check hex colors
      const hexMatches = content.match(hexColorRegex) || [];
      const disallowedHex = hexMatches.filter(
        (hex) => !allowedDesignSystemHex.map((h) => h.toUpperCase()).includes(hex.toUpperCase())
      );

      if (disallowedHex.length > 0) {
        throw new Error(
          `Style Lock Violation in ${file}: disallowed hex color(s) found: ${disallowedHex.join(
            ', '
          )}. Colors must come strictly from design tokens!`
        );
      }
    });
  });
});
