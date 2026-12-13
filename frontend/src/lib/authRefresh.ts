import { refreshClient } from './api';
import { tokenStore } from '../auth/tokenStore';
import { reconnectSocketWithToken } from './socket';

const SYNC_CHANNEL_NAME = 'medconsults_auth_sync';
const WEB_LOCK_NAME = 'medconsults_auth_refresh';

export type AuthSyncMessage =
  | { type: 'REFRESH_SUCCESS'; accessToken: string }
  | { type: 'AUTH_LOGOUT' };

/**
 * Extracts expiration time (in ms) from JWT payload without verifying signature.
 */
export function parseTokenExp(token: string): number | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const base64Url = parts[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    const payload = JSON.parse(jsonPayload);
    return typeof payload.exp === 'number' ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

let authChannel: BroadcastChannel | null = null;
if (typeof window !== 'undefined' && typeof BroadcastChannel !== 'undefined') {
  try {
    authChannel = new BroadcastChannel(SYNC_CHANNEL_NAME);
    authChannel.onmessage = (event: MessageEvent<AuthSyncMessage>) => {
      const data = event.data;
      if (data?.type === 'REFRESH_SUCCESS' && data.accessToken) {
        tokenStore.set(data.accessToken);
        scheduleProactiveRefresh(data.accessToken);
        notifyConnectionStatus(false);
      } else if (data?.type === 'AUTH_LOGOUT') {
        tokenStore.clear();
        clearProactiveRefresh();
        notifyLogout();
      }
    };
  } catch {
    // BroadcastChannel unsupported or blocked
  }
}

export function broadcastAuthSync(msg: AuthSyncMessage): void {
  try {
    authChannel?.postMessage(msg);
  } catch {
    // Ignore broadcast errors
  }
}

export function notifyConnectionStatus(isReconnecting: boolean): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('medconsults:connection_status', { detail: { isReconnecting } })
    );
  }
}

export function notifyLogout(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('medconsults:auth_logout'));
  }
}

let refreshPromise: Promise<string> | null = null;

async function doRefreshHttp(retryCount = 0): Promise<string> {
  try {
    const res = await refreshClient.post<{
      success: true;
      data: { accessToken: string };
    }>('/auth/refresh');

    const token = res.data?.data?.accessToken;
    if (!token) {
      throw new Error('No access token returned from refresh endpoint');
    }

    tokenStore.set(token);
    scheduleProactiveRefresh(token);
    reconnectSocketWithToken(token);
    notifyConnectionStatus(false);
    broadcastAuthSync({ type: 'REFRESH_SUCCESS', accessToken: token });
    return token;
  } catch (error: unknown) {
    const axiosErr = error as { response?: { status?: number; data?: { error?: { code?: string } } } };
    const status = axiosErr.response?.status;
    const errorCode = axiosErr.response?.data?.error?.code;

    // Retry once if 401 with REFRESH_TOKEN_INVALID
    if (status === 401 && errorCode === 'REFRESH_TOKEN_INVALID') {
      if (retryCount < 1) {
        await new Promise((r) => setTimeout(r, 200));
        return doRefreshHttp(retryCount + 1);
      }
      // Re-failed after one retry: definitive session termination
      tokenStore.clear();
      clearProactiveRefresh();
      broadcastAuthSync({ type: 'AUTH_LOGOUT' });
      notifyLogout();
      throw error;
    }

    // Network error (no response) or 5xx server error: never sign out
    if (!axiosErr.response || (status !== undefined && status >= 500 && status <= 599)) {
      notifyConnectionStatus(true);
    }

    throw error;
  }
}

/**
 * Module-level single-flight refresh coordinated across tabs via Web Locks API
 * with BroadcastChannel adoption and proactive timer scheduling.
 */
export async function requestTokenRefresh(retryCount = 0): Promise<string> {
  // If a refresh is already in-flight in this tab, return the same promise
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    try {
      // Coordinate across tabs using Web Locks API when available
      if (
        typeof navigator !== 'undefined' &&
        'locks' in navigator &&
        typeof navigator.locks?.request === 'function'
      ) {
        return await navigator.locks.request(WEB_LOCK_NAME, async () => {
          // Check if another tab refreshed while we waited for the lock
          const currentToken = tokenStore.get();
          if (currentToken) {
            const exp = parseTokenExp(currentToken);
            if (exp && exp - Date.now() > 60_000) {
              return currentToken;
            }
          }
          return await doRefreshHttp(retryCount);
        });
      }

      // Fallback if Web Locks API is not available
      const currentToken = tokenStore.get();
      if (currentToken) {
        const exp = parseTokenExp(currentToken);
        if (exp && exp - Date.now() > 60_000) {
          return currentToken;
        }
      }
      return await doRefreshHttp(retryCount);
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

let proactiveTimer: ReturnType<typeof setTimeout> | null = null;

export function scheduleProactiveRefresh(token: string): void {
  if (proactiveTimer) {
    clearTimeout(proactiveTimer);
    proactiveTimer = null;
  }
  const expMs = parseTokenExp(token);
  if (!expMs) return;

  // Trigger proactive refresh ~60 seconds before access token expires
  const msUntilRefresh = Math.max(1, expMs - Date.now() - 60_000);
  proactiveTimer = setTimeout(() => {
    requestTokenRefresh().catch(() => {});
  }, msUntilRefresh);
}

export function clearProactiveRefresh(): void {
  if (proactiveTimer) {
    clearTimeout(proactiveTimer);
    proactiveTimer = null;
  }
}

/**
 * Proactively refreshes when the browser tab regains focus or visibility
 * if the access token has less than 60 seconds of validity remaining.
 */
export function setupAuthVisibilityListeners(): () => void {
  if (typeof window === 'undefined') return () => {};

  const checkAndRefreshIfNeeded = () => {
    const token = tokenStore.get();
    if (!token) return;
    const expMs = parseTokenExp(token);
    if (expMs && expMs - Date.now() < 60_000) {
      requestTokenRefresh().catch(() => {});
    }
  };

  const onVisibilityChange = () => {
    if (document.visibilityState === 'visible') {
      checkAndRefreshIfNeeded();
    }
  };

  const onFocus = () => {
    checkAndRefreshIfNeeded();
  };

  document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('focus', onFocus);

  return () => {
    document.removeEventListener('visibilitychange', onVisibilityChange);
    window.removeEventListener('focus', onFocus);
  };
}
