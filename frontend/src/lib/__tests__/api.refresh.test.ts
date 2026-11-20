import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import { api, refreshClient } from '../api';
import { tokenStore } from '../../auth/tokenStore';

describe('API Refresh Interceptor', () => {
  let apiMock: MockAdapter;
  let refreshMock: MockAdapter;

  beforeEach(() => {
    apiMock = new MockAdapter(api);
    refreshMock = new MockAdapter(refreshClient);
    tokenStore.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    apiMock.restore();
    refreshMock.restore();
  });

  it('attaches Authorization header when access token is in memory', async () => {
    tokenStore.set('current-access-token');

    apiMock.onGet('/test-auth').reply((config) => {
      expect(config.headers?.Authorization).toBe('Bearer current-access-token');
      return [200, { success: true, data: 'ok' }];
    });

    const res = await api.get('/test-auth');
    expect(res.data.success).toBe(true);
  });

  it('refreshes token on 401 TOKEN_EXPIRED and retries the original request', async () => {
    tokenStore.set('expired-access-token');

    // First call returns 401 TOKEN_EXPIRED
    apiMock
      .onGet('/protected-data')
      .replyOnce(401, {
        success: false,
        error: { code: 'TOKEN_EXPIRED', message: 'JWT expired' },
      })
      .onGet('/protected-data')
      .reply(200, { success: true, data: { message: 'Refreshed access' } });

    // Refresh client receives POST /auth/refresh
    refreshMock.onPost('/auth/refresh').reply(200, {
      success: true,
      data: { accessToken: 'fresh-new-jwt-token' },
    });

    const response = await api.get('/protected-data');

    expect(response.status).toBe(200);
    expect(response.data.data.message).toBe('Refreshed access');
    expect(tokenStore.get()).toBe('fresh-new-jwt-token');
  });

  it('queues concurrent requests during single-flight refresh without calling refresh multiple times', async () => {
    tokenStore.set('expired-access-token');

    let refreshCount = 0;
    refreshMock.onPost('/auth/refresh').reply(() => {
      refreshCount++;
      return [200, { success: true, data: { accessToken: 'single-flight-token' } }];
    });

    apiMock
      .onGet('/req-1')
      .replyOnce(401, { success: false, error: { code: 'TOKEN_EXPIRED' } })
      .onGet('/req-1')
      .reply(200, { success: true, req: 1 });

    apiMock
      .onGet('/req-2')
      .replyOnce(401, { success: false, error: { code: 'TOKEN_EXPIRED' } })
      .onGet('/req-2')
      .reply(200, { success: true, req: 2 });

    // Launch both concurrently
    const [res1, res2] = await Promise.all([api.get('/req-1'), api.get('/req-2')]);

    expect(res1.data.req).toBe(1);
    expect(res2.data.req).toBe(2);
    expect(refreshCount).toBe(1); // Single-flight verification
    expect(tokenStore.get()).toBe('single-flight-token');
  });

  it('clears tokenStore and prevents loops when refresh fails', async () => {
    tokenStore.set('stale-token');

    apiMock.onGet('/failing-endpoint').reply(401, {
      success: false,
      error: { code: 'TOKEN_EXPIRED', message: 'Expired' },
    });

    refreshMock.onPost('/auth/refresh').reply(401, {
      success: false,
      error: { code: 'REFRESH_TOKEN_INVALID', message: 'Invalid refresh token' },
    });

    await expect(api.get('/failing-endpoint')).rejects.toThrow();
    expect(tokenStore.get()).toBeNull();
  });
});
