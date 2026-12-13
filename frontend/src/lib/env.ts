import { z } from 'zod';

const envSchema = z.object({
  VITE_API_BASE_URL: z.string().url('VITE_API_URL or VITE_API_BASE_URL must be a valid URL'),
  VITE_SOCKET_URL: z.string().url('VITE_SOCKET_URL must be a valid URL').optional(),
});

const rawApiUrl = String(import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL || '')
  .trim()
  .replace(/\/api\/v1\/?$/, '')
  .replace(/\/+$/, '');

const rawSocketUrl = import.meta.env.VITE_SOCKET_URL
  ? String(import.meta.env.VITE_SOCKET_URL).trim().replace(/\/+$/, '')
  : undefined;

export const env = envSchema.parse({
  VITE_API_BASE_URL: rawApiUrl,
  VITE_SOCKET_URL: rawSocketUrl || undefined,
});
