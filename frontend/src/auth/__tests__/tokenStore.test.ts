import { describe, it, expect, beforeEach, vi } from 'vitest';
import { tokenStore } from '../tokenStore';

describe('tokenStore (In-Memory Access Token)', () => {
  beforeEach(() => {
    tokenStore.clear();
  });

  it('starts with a null token', () => {
    expect(tokenStore.get()).toBeNull();
  });

  it('sets and retrieves an in-memory access token', () => {
    tokenStore.set('sample-jwt-token-123');
    expect(tokenStore.get()).toBe('sample-jwt-token-123');
  });

  it('notifies listeners when token changes', () => {
    const listener = vi.fn();
    const unsubscribe = tokenStore.subscribe(listener);

    tokenStore.set('new-token-456');
    expect(listener).toHaveBeenCalledWith('new-token-456');

    tokenStore.clear();
    expect(listener).toHaveBeenCalledWith(null);

    unsubscribe();
    tokenStore.set('another-token');
    expect(listener).toHaveBeenCalledTimes(2); // Not called after unsubscribe
  });

  it('clears token properly without touching storage', () => {
    tokenStore.set('temporary-token');
    tokenStore.clear();
    expect(tokenStore.get()).toBeNull();
  });
});
