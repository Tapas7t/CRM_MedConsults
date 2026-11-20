import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api, refreshClient, getApiError } from '../lib/api';
import { tokenStore } from './tokenStore';
import type { User, UserRole, DoctorProfile } from '../types';

interface AuthContextType {
  user: User | null;
  doctorProfile: DoctorProfile | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<User>;
  demoLogin: (role: UserRole) => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  setUser: React.Dispatch<React.SetStateAction<User | null>>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [doctorProfile, setDoctorProfile] = useState<DoctorProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const fetchCurrentUser = useCallback(async () => {
    try {
      const res = await api.get<{
        success: true;
        data: { user: User; doctorProfile?: DoctorProfile };
      }>('/users/me');

      setUser(res.data.data.user);
      if (res.data.data.doctorProfile) {
        setDoctorProfile(res.data.data.doctorProfile);
      }
    } catch {
      setUser(null);
      setDoctorProfile(null);
      tokenStore.clear();
    }
  }, []);

  // Restore session on mount via HttpOnly refresh cookie
  useEffect(() => {
    let isMounted = true;

    async function restoreSession() {
      try {
        const refreshRes = await refreshClient.post<{
          success: true;
          data: { accessToken: string };
        }>('/auth/refresh');

        const accessToken = refreshRes.data?.data?.accessToken;
        if (accessToken && isMounted) {
          tokenStore.set(accessToken);
          await fetchCurrentUser();
        }
      } catch {
        // No active refresh session or invalid session
        if (isMounted) {
          tokenStore.clear();
          setUser(null);
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    restoreSession();

    return () => {
      isMounted = false;
    };
  }, [fetchCurrentUser]);

  const login = async (email: string, password: string): Promise<User> => {
    try {
      const res = await api.post<{
        success: true;
        data: {
          accessToken: string;
          user: User;
          doctorProfile?: DoctorProfile;
        };
      }>('/auth/login', { email, password });

      const { accessToken, user: loggedInUser, doctorProfile: docProf } = res.data.data;
      tokenStore.set(accessToken);
      setUser(loggedInUser);
      if (docProf) {
        setDoctorProfile(docProf);
      }
      return loggedInUser;
    } catch (err) {
      throw getApiError(err);
    }
  };

  const demoLogin = async (role: UserRole): Promise<User> => {
    try {
      const res = await api.post<{
        success: true;
        data: {
          accessToken: string;
          user: User;
          doctorProfile?: DoctorProfile;
        };
      }>('/auth/demo-login', { role });

      const { accessToken, user: loggedInUser, doctorProfile: docProf } = res.data.data;
      tokenStore.set(accessToken);
      setUser(loggedInUser);
      if (docProf) {
        setDoctorProfile(docProf);
      }
      return loggedInUser;
    } catch (err) {
      throw getApiError(err);
    }
  };

  const logout = async (): Promise<void> => {
    try {
      await refreshClient.post('/auth/logout');
    } catch {
      // Ignore logout network errors; clear local session anyway
    } finally {
      tokenStore.clear();
      setUser(null);
      setDoctorProfile(null);
    }
  };

  const refreshUser = async (): Promise<void> => {
    await fetchCurrentUser();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        doctorProfile,
        isAuthenticated: Boolean(user),
        isLoading,
        login,
        demoLogin,
        logout,
        refreshUser,
        setUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

export function getDefaultRouteForRole(role: UserRole): string {
  switch (role) {
    case 'patient':
      return '/patient';
    case 'doctor':
      return '/doctor';
    case 'staff':
      return '/staff';
    case 'admin':
      return '/admin';
    default:
      return '/';
  }
}
