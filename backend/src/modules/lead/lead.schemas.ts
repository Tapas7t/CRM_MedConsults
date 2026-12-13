import { z } from 'zod';
import { LEAD_STAGES, LEAD_SOURCES, LeadStage, LeadSource } from '../../types/index.js';
import { idParamSchema, objectIdSchema } from '../../middleware/validate.js';

export const leadIdParamSchema = idParamSchema;

export const createLeadSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters long').max(100),
  phone: z
    .string()
    .trim()
    .min(10, 'Phone number must be at least 10 digits')
    .max(15, 'Phone number cannot exceed 15 digits'),
  email: z.string().trim().email('Invalid email address').toLowerCase().optional(),
  interest: z.string().trim().max(500).optional(),
  source: z.enum(LEAD_SOURCES as [LeadSource, ...LeadSource[]]).default('website'),
  ownerId: objectIdSchema.optional(),
});

export const updateLeadSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  phone: z.string().trim().min(10).max(15).optional(),
  email: z.string().trim().email('Invalid email address').toLowerCase().optional(),
  interest: z.string().trim().max(500).optional(),
  source: z.enum(LEAD_SOURCES as [LeadSource, ...LeadSource[]]).optional(),
  ownerId: objectIdSchema.nullable().optional(),
});

export const createLeadStageSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, 'Stage title must be at least 2 characters')
    .max(50, 'Stage title cannot exceed 50 characters'),
  dotColor: z
    .string()
    .trim()
    .regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, 'Invalid hex color code')
    .optional()
    .default('#3FA396'),
});

export const updateLeadStageSchema = z.object({
  title: z.string().trim().min(2).max(50).optional(),
  dotColor: z
    .string()
    .trim()
    .regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, 'Invalid hex color code')
    .optional(),
  order: z.number().int().min(0).optional(),
});

export type CreateLeadStageInput = z.infer<typeof createLeadStageSchema>;
export type UpdateLeadStageInput = z.infer<typeof updateLeadStageSchema>;

export const reorderLeadStagesSchema = z.object({
  stageKeys: z.array(z.string().trim().min(1, 'Stage key cannot be empty')).min(1, 'At least one stage key is required'),
});

export type ReorderLeadStagesInput = z.infer<typeof reorderLeadStagesSchema>;

export const stageIdParamSchema = z.object({
  id: z.string().trim().min(1, 'Stage identifier is required'),
});

export const changeLeadStageSchema = z
  .object({
    stage: z.string().trim().min(1, 'Stage is required').max(50),
    lostReason: z.string().trim().max(500).optional(),
  })
  .refine(
    (data) => {
      if (data.stage === 'lost') {
        return !!data.lostReason && data.lostReason.trim().length >= 2;
      }
      return true;
    },
    {
      message: 'A reason is required when moving a lead to lost status',
      path: ['lostReason'],
    }
  );

export const getLeadsQuerySchema = z.object({
  stage: z.string().trim().optional(),
  source: z.enum(LEAD_SOURCES as [LeadSource, ...LeadSource[]]).optional(),
  ownerId: objectIdSchema.optional(),
  q: z.string().trim().optional(),
  from: z.string().refine((val) => !isNaN(Date.parse(val.includes('T') ? val : `${val}T00:00:00+05:30`)), { message: 'Invalid date format' }).optional(),
  to: z.string().refine((val) => !isNaN(Date.parse(val.includes('T') ? val : `${val}T00:00:00+05:30`)), { message: 'Invalid date format' }).optional(),
  page: z.coerce.number().int().min(1, 'Page must be a positive integer').default(1),
  limit: z.coerce.number().int().min(1, 'Limit must be at least 1').max(100, 'Limit cannot exceed 100').default(20),
});

export const publicEnquirySchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters long').max(100),
  phone: z
    .string()
    .trim()
    .min(10, 'Phone number must be at least 10 digits')
    .max(15, 'Phone number cannot exceed 15 digits'),
  concern: z.string().trim().min(2, 'Concern must be at least 2 characters long').max(500),
  email: z.string().trim().email('Invalid email address').toLowerCase().optional(),
  preferredSpecialty: z.string().trim().max(100).optional(),
  honeypot: z.string().optional(), // Hidden bot field
  websiteUrl: z.string().optional(), // Alternative honeypot field
});

export type CreateLeadInput = z.infer<typeof createLeadSchema>;
export type UpdateLeadInput = z.infer<typeof updateLeadSchema>;
export type ChangeLeadStageInput = z.infer<typeof changeLeadStageSchema>;
export type GetLeadsQuery = z.infer<typeof getLeadsQuerySchema>;
export type PublicEnquiryInput = z.infer<typeof publicEnquirySchema>;
