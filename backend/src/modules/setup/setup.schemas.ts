import { z } from 'zod';
import { passwordSchema } from '../auth/auth.schemas.js';

export const setupAdminSchema = z
  .object({
    setupToken: z.string().min(1, 'Setup token is required'),
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
    email: z.string().trim().email('Invalid email address').toLowerCase(),
    password: passwordSchema,
  })
  .strict();

export type SetupAdminInput = z.infer<typeof setupAdminSchema>;
