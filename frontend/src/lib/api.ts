import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { env } from './env';
import { tokenStore } from '../auth/tokenStore';
import { requestTokenRefresh } from './authRefresh';
import type { ApiErrorPayload, ApiErrorResponse } from '../types';

export const API_BASE_URL = `${env.VITE_API_BASE_URL}/api/v1`;

// Standalone refresh client: no interceptors to avoid circular refresh loops
export const refreshClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Primary application API client with interceptors
export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Attach access token from memory if present
api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = tokenStore.get();
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor with single-flight refresh on 401 TOKEN_EXPIRED
api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiErrorResponse>) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };

    // Check if error is 401 with code TOKEN_EXPIRED
    const isTokenExpired =
      error.response?.status === 401 &&
      error.response?.data?.error?.code === 'TOKEN_EXPIRED';

    if (isTokenExpired && originalRequest && !originalRequest._retry) {
      originalRequest._retry = true;
      try {
        const newAccessToken = await requestTokenRefresh();
        if (originalRequest.headers) {
          originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
        }
        return api(originalRequest);
      } catch (refreshErr) {
        return Promise.reject(refreshErr);
      }
    }

    return Promise.reject(error);
  }
);

/**
 * Normalizes an API error into a typed payload for display in forms and toasts.
 */
export function getApiError(error: unknown): ApiErrorPayload {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as ApiErrorResponse | undefined;
    if (data?.error?.message) {
      return {
        code: data.error.code || 'UNKNOWN_ERROR',
        message: data.error.message,
        fields: data.error.fields,
      };
    }

    if (error.response?.status === 429) {
      return {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many requests. Please wait a moment before trying again.',
      };
    }

    if (error.response?.status === 423) {
      return {
        code: 'ACCOUNT_LOCKED',
        message: 'Account temporarily locked due to consecutive failed attempts. Please try again after 15 minutes.',
      };
    }

    if (error.message) {
      return {
        code: 'NETWORK_ERROR',
        message: error.message,
      };
    }
  }

  if (error instanceof Error) {
    return {
      code: 'GENERIC_ERROR',
      message: error.message,
    };
  }

  return {
    code: 'UNKNOWN_ERROR',
    message: 'An unexpected error occurred. Please try again.',
  };
}
