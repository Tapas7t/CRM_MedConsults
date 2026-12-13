import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api, refreshClient, getApiError } from '../lib/api';
import { tokenStore } from './tokenStore';
import {
  requestTokenRefresh,
  scheduleProactiveRefresh,
  clearProactiveRefresh,
  setupAuthVisibilityListeners,
  broadcastAuthSync,
} from '../lib/authRefresh';
import { connectSocket, disconnectSocket } from '../lib/socket';
import type { User, UserRole, DoctorProfile } from '../types';

interface AuthContextType {
  user: User | null;
  doctorProfile: DoctorProfile | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isReconnecting?: boolean;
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
  const [isReconnecting, setIsReconnecting] = useState(false);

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

  // Restore session on mount via HttpOnly refresh cookie (StrictMode safe via requestTokenRefresh)
  useEffect(() => {
    let isMounted = true;

    async function restoreSession() {
      try {
        const accessToken = await requestTokenRefresh();
        if (accessToken && isMounted) {
          tokenStore.set(accessToken);
          connectSocket(accessToken);
          await fetchCurrentUser();
        }
      } catch (err: unknown) {
        if (isMounted) {
          const axiosErr = err as { response?: { status?: number; data?: { error?: { code?: string } } } };
          const isInvalidToken =
            axiosErr?.response?.status === 401 &&
            axiosErr?.response?.data?.error?.code === 'REFRESH_TOKEN_INVALID';

          if (isInvalidToken) {
            tokenStore.clear();
            setUser(null);
            setDoctorProfile(null);
          }
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    restoreSession();

    // Listen for tab focus and visibility changes to refresh proactively
    const cleanupVisibility = setupAuthVisibilityListeners();

    // Listen for connection status changes (network issues or 5xx)
    const handleConnectionStatus = (e: Event) => {
      const customEvent = e as CustomEvent<{ isReconnecting: boolean }>;
      if (typeof customEvent.detail?.isReconnecting === 'boolean' && isMounted) {
        setIsReconnecting(customEvent.detail.isReconnecting);
      }
    };
    window.addEventListener('medconsults:connection_status', handleConnectionStatus);

    // Listen for logout events (e.g. from other tabs or invalid refresh)
    const handleLogoutEvent = () => {
      if (isMounted) {
        tokenStore.clear();
        clearProactiveRefresh();
        setUser(null);
        setDoctorProfile(null);
      }
    };
    window.addEventListener('medconsults:auth_logout', handleLogoutEvent);

    return () => {
      isMounted = false;
      cleanupVisibility();
      window.removeEventListener('medconsults:connection_status', handleConnectionStatus);
      window.removeEventListener('medconsults:auth_logout', handleLogoutEvent);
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
      scheduleProactiveRefresh(accessToken);
      connectSocket(accessToken);
      setIsReconnecting(false);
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
      scheduleProactiveRefresh(accessToken);
      connectSocket(accessToken);
      setIsReconnecting(false);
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
      broadcastAuthSync({ type: 'AUTH_LOGOUT' });
      clearProactiveRefresh();
      disconnectSocket();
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
        isReconnecting,
        login,
        demoLogin,
        logout,
        refreshUser,
        setUser,
      }}
    >
      {isReconnecting && (
        <div
          role="status"
          aria-live="polite"
          className="bg-amber-600 text-white text-xs font-medium text-center py-1.5 px-4 sticky top-0 z-[100] shadow-sm flex items-center justify-center gap-2"
        >
          <span className="inline-block w-2 h-2 rounded-full bg-white animate-pulse" />
          <span>Connecting to clinic server... Your session is preserved.</span>
        </div>
      )}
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
