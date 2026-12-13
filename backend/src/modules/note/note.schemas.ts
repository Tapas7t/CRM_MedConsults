import { z } from 'zod';
import { idParamSchema, objectIdSchema } from '../../middleware/validate.js';

export const createNoteSchema = z.object({
  patientId: objectIdSchema,
  appointmentId: objectIdSchema.optional(),
  body: z.string().min(1, 'Note body is required').max(5000, 'Note body cannot exceed 5000 characters'),
  visibility: z.enum(['clinical', 'shared', 'internal']),
  isDraft: z.boolean().default(false),
  amends: objectIdSchema.optional(),
});

export const updateNoteSchema = z.object({
  body: z.string().min(1, 'Note body cannot be empty').max(5000, 'Note body cannot exceed 5000 characters').optional(),
  visibility: z.enum(['clinical', 'shared', 'internal']).optional(),
  isDraft: z.boolean().optional(),
});

export const getNotesQuerySchema = z.object({
  patientId: objectIdSchema.optional(),
  author: z.enum(['me']).optional(),
  status: z.enum(['draft', 'finalised']).optional(),
  isDraft: z.coerce.boolean().optional(),
  visibility: z.enum(['clinical', 'shared', 'internal']).optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  page: z.coerce.number().int().min(1, 'Page must be a positive integer').default(1),
  limit: z.coerce.number().int().min(1, 'Limit must be at least 1').max(100, 'Limit cannot exceed 100').default(20),
});

export const noteIdParamSchema = idParamSchema;

export type CreateNoteInput = z.infer<typeof createNoteSchema>;
export type UpdateNoteInput = z.infer<typeof updateNoteSchema>;
export type GetNotesQuery = z.infer<typeof getNotesQuerySchema>;
export type NoteIdParam = z.infer<typeof noteIdParamSchema>;
