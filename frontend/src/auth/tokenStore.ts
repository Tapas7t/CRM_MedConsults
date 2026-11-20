/**
 * In-memory Access Token Store.
 * Strict Security Rule: Never store access tokens in localStorage, sessionStorage,
 * or cookies. Access tokens live strictly in memory and are discarded on reload.
 * Session restoration is performed via HttpOnly refresh cookie to POST /api/v1/auth/refresh.
 */

type TokenListener = (token: string | null) => void;

let inMemoryToken: string | null = null;
const listeners = new Set<TokenListener>();

export const tokenStore = {
  get(): string | null {
    return inMemoryToken;
  },

  set(token: string | null): void {
    inMemoryToken = token;
    listeners.forEach((listener) => {
      try {
        listener(token);
      } catch {
        // Suppress listener errors in production
      }
    });
  },

  clear(): void {
    inMemoryToken = null;
    listeners.forEach((listener) => {
      try {
        listener(null);
      } catch {
        // Suppress listener errors in production
      }
    });
  },

  subscribe(listener: TokenListener): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
