import { z } from 'zod';
import { idParamSchema, objectIdSchema } from '../../middleware/validate.js';

export const createTaskSchema = z.object({
  title: z.string().min(1, 'Task title is required').max(200, 'Title cannot exceed 200 characters'),
  description: z.string().max(2000, 'Description cannot exceed 2000 characters').optional(),
  patientId: objectIdSchema.optional(),
  leadId: objectIdSchema.optional(),
  assignedTo: objectIdSchema.optional(),
  dueDate: z.string().datetime({ offset: true }).or(z.string().regex(/^\d{4}-\d{2}-\d{2}/)),
  priority: z.enum(['high', 'medium', 'low']).default('medium'),
});

export const updateTaskSchema = z.object({
  title: z.string().min(1, 'Title cannot be empty').max(200).optional(),
  description: z.string().max(2000).optional(),
  patientId: objectIdSchema.optional(),
  leadId: objectIdSchema.optional(),
  assignedTo: objectIdSchema.optional(),
  dueDate: z.string().datetime({ offset: true }).or(z.string().regex(/^\d{4}-\d{2}-\d{2}/)).optional(),
  priority: z.enum(['high', 'medium', 'low']).optional(),
  status: z.enum(['open', 'completed']).optional(),
});

export const getTasksQuerySchema = z.object({
  tab: z.enum(['today', 'upcoming', 'overdue', 'completed']).optional(),
  assignedTo: objectIdSchema.optional(),
  priority: z.enum(['high', 'medium', 'low']).optional(),
  patientId: objectIdSchema.optional(),
  leadId: objectIdSchema.optional(),
  page: z.coerce.number().int().min(1, 'Page must be a positive integer').default(1),
  limit: z.coerce.number().int().min(1, 'Limit must be at least 1').max(100, 'Limit cannot exceed 100').default(20),
});

export const taskIdParamSchema = idParamSchema;

export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
export type GetTasksQuery = z.infer<typeof getTasksQuerySchema>;
export type TaskIdParam = z.infer<typeof taskIdParamSchema>;
