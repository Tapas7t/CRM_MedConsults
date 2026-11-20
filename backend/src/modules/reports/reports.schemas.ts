import { z } from 'zod';

export const reportDateSchema = z
  .string()
  .refine((val) => !isNaN(Date.parse(val.includes('T') ? val : `${val}T00:00:00+05:30`)), {
    message: 'Invalid date format',
  })
  .optional();

export const reportDateRangeSchema = z.object({
  from: reportDateSchema,
  to: reportDateSchema,
});

export const leadsOverTimeQuerySchema = z.object({
  from: reportDateSchema,
  to: reportDateSchema,
  granularity: z.enum(['day', 'week']).default('day'),
});

export const exportCsvQuerySchema = z.object({
  type: z.enum(['leads', 'appointments', 'patients']),
  from: reportDateSchema,
  to: reportDateSchema,
});

export type ReportDateRangeQuery = z.infer<typeof reportDateRangeSchema>;
export type LeadsOverTimeQuery = z.infer<typeof leadsOverTimeQuerySchema>;
export type ExportCsvQuery = z.infer<typeof exportCsvQuerySchema>;
