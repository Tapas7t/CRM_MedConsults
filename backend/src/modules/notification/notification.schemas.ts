import { z } from 'zod';

export const getNotificationsQuerySchema = z.object({
  read: z
    .string()
    .optional()
    .transform((v) => (v === undefined ? undefined : v === 'true')),
  type: z.string().optional(),
  page: z.string().optional().transform((v) => (v ? Math.max(1, parseInt(v, 10) || 1) : 1)),
  limit: z.string().optional().transform((v) => (v ? Math.min(100, Math.max(1, parseInt(v, 10) || 20)) : 20)),
});

export type GetNotificationsQuery = z.infer<typeof getNotificationsQuerySchema>;
