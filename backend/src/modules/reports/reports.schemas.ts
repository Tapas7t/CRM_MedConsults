import { z } from 'zod';

export const reportDateRangeSchema = z.object({
  from: z.string().optional(),
  to: z.string().optional(),
});

export const leadsOverTimeQuerySchema = z.object({
  from: z.string().optional(),
  to: z.string().optional(),
  granularity: z.enum(['day', 'week']).default('day'),
});

export const exportCsvQuerySchema = z.object({
  type: z.enum(['leads', 'appointments', 'patients']),
  from: z.string().optional(),
  to: z.string().optional(),
});

export type ReportDateRangeQuery = z.infer<typeof reportDateRangeSchema>;
export type LeadsOverTimeQuery = z.infer<typeof leadsOverTimeQuerySchema>;
export type ExportCsvQuery = z.infer<typeof exportCsvQuerySchema>;
