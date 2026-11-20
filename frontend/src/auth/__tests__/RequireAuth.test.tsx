import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { RequireAuth } from '../RequireAuth';
import * as AuthContextModule from '../AuthContext';
import type { User } from '../../types';

describe('RequireAuth Guard', () => {
  it('shows loading spinner when authentication is validating', () => {
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: null,
      doctorProfile: null,
      isAuthenticated: false,
      isLoading: true,
      login: vi.fn(),
      demoLogin: vi.fn(),
      logout: vi.fn(),
      refreshUser: vi.fn(),
      setUser: vi.fn(),
    });

    render(
      <MemoryRouter initialEntries={['/protected']}>
        <Routes>
          <Route element={<RequireAuth />}>
            <Route path="/protected" element={<div>Protected Content</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText(/Validating medical session/i)).toBeInTheDocument();
    expect(screen.queryByText('Protected Content')).not.toBeInTheDocument();
  });

  it('redirects unauthenticated users to /sign-in with from state', () => {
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

    render(
      <MemoryRouter initialEntries={['/protected']}>
        <Routes>
          <Route path="/sign-in" element={<div>Sign In Screen</div>} />
          <Route element={<RequireAuth />}>
            <Route path="/protected" element={<div>Protected Content</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('Sign In Screen')).toBeInTheDocument();
    expect(screen.queryByText('Protected Content')).not.toBeInTheDocument();
  });

  it('renders child routes when user is authenticated', () => {
    const mockUser: User = {
      _id: '123',
      name: 'Dr. Test',
      email: 'dr@example.com',
      role: 'doctor',
      emailVerified: true,
      status: 'active',
      createdAt: '',
      updatedAt: '',
    };

    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: mockUser,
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
      <MemoryRouter initialEntries={['/protected']}>
        <Routes>
          <Route element={<RequireAuth />}>
            <Route path="/protected" element={<div>Protected Doctor Area</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('Protected Doctor Area')).toBeInTheDocument();
  });

  it('displays unverified email notice banner for unverified patients without crashing', () => {
    const unverifiedPatient: User = {
      _id: '456',
      name: 'Unverified Patient',
      email: 'patient@example.com',
      role: 'patient',
      emailVerified: false,
      status: 'active',
      createdAt: '',
      updatedAt: '',
    };

    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: unverifiedPatient,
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
      <MemoryRouter initialEntries={['/patient']}>
        <Routes>
          <Route element={<RequireAuth />}>
            <Route path="/patient" element={<div>Patient Content</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText(/Your email address is unverified/i)).toBeInTheDocument();
    expect(screen.getByText('Patient Content')).toBeInTheDocument();
  });

  it('displays pending approval notice banner for pending doctors without crashing', () => {
    const pendingDoctor: User = {
      _id: '789',
      name: 'Pending Doctor',
      email: 'pending.doc@example.com',
      role: 'doctor',
      emailVerified: true,
      status: 'pending',
      createdAt: '',
      updatedAt: '',
    };

    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: pendingDoctor,
      doctorProfile: {
        _id: 'doc789',
        userId: '789',
        specialty: 'Cardiology',
        qualifications: ['MBBS'],
        registrationNo: 'MMC-12345',
        experienceYears: 5,
        languages: ['English'],
        consultationFee: 1000,
        approvalStatus: 'pending',
        isOnline: false,
        slotMinutes: 15,
      },
      isAuthenticated: true,
      isLoading: false,
      login: vi.fn(),
      demoLogin: vi.fn(),
      logout: vi.fn(),
      refreshUser: vi.fn(),
      setUser: vi.fn(),
    });

    render(
      <MemoryRouter initialEntries={['/doctor']}>
        <Routes>
          <Route element={<RequireAuth />}>
            <Route path="/doctor" element={<div>Doctor Dashboard</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText(/Your doctor credential profile is under review/i)).toBeInTheDocument();
    expect(screen.getByText('Doctor Dashboard')).toBeInTheDocument();
  });
});
