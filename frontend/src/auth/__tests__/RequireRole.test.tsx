import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { RequireRole } from '../RequireRole';
import * as AuthContextModule from '../AuthContext';
import type { User } from '../../types';

describe('RequireRole Guard', () => {
  it('allows access when user role is in the allowed list', () => {
    const patientUser: User = {
      _id: '1',
      name: 'Patient Test',
      email: 'p@example.com',
      role: 'patient',
      emailVerified: true,
      status: 'active',
      createdAt: '',
      updatedAt: '',
    };

    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: patientUser,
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
          <Route element={<RequireRole roles={['patient']} />}>
            <Route path="/patient" element={<div>Patient Portal Active</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('Patient Portal Active')).toBeInTheDocument();
  });

  it('redirects user to their own role dashboard if unauthorized', () => {
    const patientUser: User = {
      _id: '1',
      name: 'Patient Test',
      email: 'p@example.com',
      role: 'patient',
      emailVerified: true,
      status: 'active',
      createdAt: '',
      updatedAt: '',
    };

    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: patientUser,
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
      <MemoryRouter initialEntries={['/admin']}>
        <Routes>
          <Route path="/patient" element={<div>Patient Home View</div>} />
          <Route element={<RequireRole roles={['admin']} />}>
            <Route path="/admin" element={<div>Admin Console</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    // Patient trying to access /admin is redirected to /patient
    expect(screen.getByText('Patient Home View')).toBeInTheDocument();
    expect(screen.queryByText('Admin Console')).not.toBeInTheDocument();
  });
});
