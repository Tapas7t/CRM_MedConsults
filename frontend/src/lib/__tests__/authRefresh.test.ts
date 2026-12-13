import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import { refreshClient } from '../api';
import { tokenStore } from '../../auth/tokenStore';
import { requestTokenRefresh } from '../authRefresh';

describe('authRefresh: multi-tab lock, single-flight, and error resilience', () => {
  let refreshMock: MockAdapter;

  beforeEach(() => {
    refreshMock = new MockAdapter(refreshClient);
    tokenStore.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    refreshMock.restore();
  });

  it('guarantees single-flight deduplication under React StrictMode double invocation', async () => {
    let callCount = 0;
    // Helper to generate a dummy JWT token with 15-minute future expiry
    const futureExp = Math.floor(Date.now() / 1000) + 900;
    const dummyJwt = `eyJhbGciOiJIUzI1NiJ9.${btoa(JSON.stringify({ exp: futureExp, userId: '123' }))}.signature`;

    refreshMock.onPost('/auth/refresh').reply(() => {
      callCount++;
      return [200, { success: true, data: { accessToken: dummyJwt } }];
    });

    // Simulate StrictMode double-mount: two calls fired concurrently
    const [token1, token2] = await Promise.all([
      requestTokenRefresh(),
      requestTokenRefresh(),
    ]);

    expect(token1).toBe(dummyJwt);
    expect(token2).toBe(dummyJwt);
    expect(callCount).toBe(1); // Exactly 1 network request made
    expect(tokenStore.get()).toBe(dummyJwt);
  });

  it('coordinates multi-tab refreshes via Web Locks so the second tab adopts the result without calling the network', async () => {
    let callCount = 0;
    const futureExp = Math.floor(Date.now() / 1000) + 900;
    const dummyJwt = `eyJhbGciOiJIUzI1NiJ9.${btoa(JSON.stringify({ exp: futureExp, userId: 'tab1' }))}.signature`;

    refreshMock.onPost('/auth/refresh').reply(() => {
      callCount++;
      return [200, { success: true, data: { accessToken: dummyJwt } }];
    });

    // Mock navigator.locks to simulate serial lock acquisition between two tabs
    let lockHolder: Promise<unknown> = Promise.resolve();
    const mockLocks = {
      request: vi.fn().mockImplementation(async (_name: string, callback: () => Promise<unknown>) => {
        // Queue behind previous holder
        const result = lockHolder.then(() => callback());
        lockHolder = result.catch(() => {});
        return result;
      }),
    };
    vi.stubGlobal('navigator', { locks: mockLocks });

    // Tab 1 initiates refresh
    const promiseTab1 = requestTokenRefresh();
    // Tab 2 arrives concurrently and awaits the lock
    const promiseTab2 = requestTokenRefresh();

    const [t1, t2] = await Promise.all([promiseTab1, promiseTab2]);

    expect(t1).toBe(dummyJwt);
    expect(t2).toBe(dummyJwt);
    expect(callCount).toBe(1); // Tab 2 adopted Tab 1's token without a second network call
    vi.unstubAllGlobals();
  });

  it('does NOT log out or clear tokenStore on network error or 5xx', async () => {
    tokenStore.set('existing-active-token');

    let connectionNoticeFired = false;
    let logoutFired = false;

    const onConnectionStatus = (e: Event) => {
      const customEvent = e as CustomEvent<{ isReconnecting: boolean }>;
      if (customEvent.detail?.isReconnecting) {
        connectionNoticeFired = true;
      }
    };
    const onLogout = () => {
      logoutFired = true;
    };

    window.addEventListener('medconsults:connection_status', onConnectionStatus);
    window.addEventListener('medconsults:auth_logout', onLogout);

    try {
      // Simulate 500 Internal Server Error
      refreshMock.onPost('/auth/refresh').reply(500, {
        success: false,
        error: { code: 'INTERNAL_ERROR', message: 'Temporary server failure' },
      });

      await expect(requestTokenRefresh()).rejects.toThrow();

      // Session must NOT be cleared on 5xx
      expect(tokenStore.get()).toBe('existing-active-token');
      expect(connectionNoticeFired).toBe(true);
      expect(logoutFired).toBe(false);

      // Now simulate network failure (no response)
      connectionNoticeFired = false;
      refreshMock.onPost('/auth/refresh').networkError();

      await expect(requestTokenRefresh()).rejects.toThrow();

      // Session still preserved
      expect(tokenStore.get()).toBe('existing-active-token');
      expect(connectionNoticeFired).toBe(true);
      expect(logoutFired).toBe(false);
    } finally {
      window.removeEventListener('medconsults:connection_status', onConnectionStatus);
      window.removeEventListener('medconsults:auth_logout', onLogout);
    }
  });

  it('logs out and clears tokenStore ONLY on REFRESH_TOKEN_INVALID after retry', async () => {
    tokenStore.set('stale-token');
    let callCount = 0;
    let logoutFired = false;

    const onLogout = () => {
      logoutFired = true;
    };
    window.addEventListener('medconsults:auth_logout', onLogout);

    try {
      refreshMock.onPost('/auth/refresh').reply(() => {
        callCount++;
        return [
          401,
          {
            success: false,
            error: {
              code: 'REFRESH_TOKEN_INVALID',
              message: 'Invalid refresh token',
            },
          },
        ];
      });

      await expect(requestTokenRefresh()).rejects.toThrow();

      // Verify retry occurred (attempt 1 + 1 retry = 2 attempts)
      expect(callCount).toBe(2);
      // After retry failure, tokenStore is cleared and logout is emitted
      expect(tokenStore.get()).toBeNull();
      expect(logoutFired).toBe(true);
    } finally {
      window.removeEventListener('medconsults:auth_logout', onLogout);
    }
  });
});
