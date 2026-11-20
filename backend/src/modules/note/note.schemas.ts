import { z } from 'zod';

export const createNoteSchema = z.object({
  patientId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid patientId format'),
  appointmentId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid appointmentId format').optional(),
  body: z.string().min(1, 'Note body is required').max(5000, 'Note body cannot exceed 5000 characters'),
  visibility: z.enum(['clinical', 'shared', 'internal']),
  isDraft: z.boolean().default(false),
  amends: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid amends note ID format').optional(),
});

export const updateNoteSchema = z.object({
  body: z.string().min(1, 'Note body cannot be empty').max(5000, 'Note body cannot exceed 5000 characters').optional(),
  visibility: z.enum(['clinical', 'shared', 'internal']).optional(),
  isDraft: z.boolean().optional(),
});

export const getNotesQuerySchema = z.object({
  patientId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid patientId format').optional(),
  page: z.string().optional().transform((v) => (v ? Math.max(1, parseInt(v, 10) || 1) : 1)),
  limit: z.string().optional().transform((v) => (v ? Math.min(100, Math.max(1, parseInt(v, 10) || 20)) : 20)),
});

export const noteIdParamSchema = z.object({
  id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid note ID format'),
});

export type CreateNoteInput = z.infer<typeof createNoteSchema>;
export type UpdateNoteInput = z.infer<typeof updateNoteSchema>;
export type GetNotesQuery = z.infer<typeof getNotesQuerySchema>;
export type NoteIdParam = z.infer<typeof noteIdParamSchema>;
