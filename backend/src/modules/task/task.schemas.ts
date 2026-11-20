import { z } from 'zod';

export const createTaskSchema = z.object({
  title: z.string().min(1, 'Task title is required').max(200, 'Title cannot exceed 200 characters'),
  description: z.string().max(2000, 'Description cannot exceed 2000 characters').optional(),
  patientId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid patientId format').optional(),
  leadId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid leadId format').optional(),
  assignedTo: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid assignedTo format'),
  dueDate: z.string().datetime({ offset: true }).or(z.string().regex(/^\d{4}-\d{2}-\d{2}/)),
  priority: z.enum(['high', 'medium', 'low']).default('medium'),
});

export const updateTaskSchema = z.object({
  title: z.string().min(1, 'Title cannot be empty').max(200).optional(),
  description: z.string().max(2000).optional(),
  patientId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
  leadId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
  assignedTo: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
  dueDate: z.string().datetime({ offset: true }).or(z.string().regex(/^\d{4}-\d{2}-\d{2}/)).optional(),
  priority: z.enum(['high', 'medium', 'low']).optional(),
  status: z.enum(['open', 'completed']).optional(),
});

export const getTasksQuerySchema = z.object({
  tab: z.enum(['today', 'upcoming', 'overdue', 'completed']).optional(),
  assignedTo: z.string().optional(),
  priority: z.enum(['high', 'medium', 'low']).optional(),
  patientId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
  leadId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
  page: z.string().optional().transform((v) => (v ? Math.max(1, parseInt(v, 10) || 1) : 1)),
  limit: z.string().optional().transform((v) => (v ? Math.min(100, Math.max(1, parseInt(v, 10) || 20)) : 20)),
});

export const taskIdParamSchema = z.object({
  id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid task ID format'),
});

export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
export type GetTasksQuery = z.infer<typeof getTasksQuerySchema>;
export type TaskIdParam = z.infer<typeof taskIdParamSchema>;
