import { z } from 'zod';
import { Types } from 'mongoose';
import { APPOINTMENT_STATUSES, AppointmentStatus, GENDERS, Gender } from '../../types/index.js';
import { idParamSchema, objectIdSchema } from '../../middleware/validate.js';

export const appointmentIdParamSchema = idParamSchema;

export const bookAppointmentSchema = z.object({
  doctorId: objectIdSchema,
  start: z.string().datetime({ offset: true }),
  reason: z.string().trim().max(120, 'Reason cannot exceed 120 characters').optional(),
  patientId: objectIdSchema.optional(),
});

export const rescheduleAppointmentSchema = z.object({
  start: z.string().datetime({ offset: true }),
  doctorId: objectIdSchema.optional(),
});

export const cancelAppointmentSchema = z.object({
  reason: z.string().trim().max(250, 'Cancellation reason cannot exceed 250 characters').optional(),
});

export const walkInAppointmentSchema = z
  .object({
    doctorId: objectIdSchema,
    start: z.string().datetime({ offset: true }).optional(),
    reason: z.string().trim().max(120, 'Reason cannot exceed 120 characters').optional(),
    patientId: objectIdSchema.optional(),
    name: z.string().trim().min(2).max(100).optional(),
    phone: z.string().trim().min(10).max(15).optional(),
    gender: z.enum(GENDERS as [Gender, ...Gender[]]).optional().default('prefer_not_to_say'),
    dob: z.string().optional(),
    age: z.coerce.number().int().min(0).max(130).optional(),
  })
  .refine(
    (data) => {
      return !!data.patientId || (!!data.name && !!data.phone);
    },
    {
      message: 'Either patientId or patient name and phone must be provided for a walk-in registration.',
      path: ['patientId'],
    }
  );

export const getAppointmentsQuerySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD').optional(),
  from: z
    .string()
    .refine(
      (val) => {
        const normalized = val.replace(' ', '+');
        return !isNaN(Date.parse(normalized.includes('T') ? normalized : `${normalized}T00:00:00+05:30`));
      },
      { message: 'Invalid date format' }
    )
    .optional(),
  to: z
    .string()
    .refine(
      (val) => {
        const normalized = val.replace(' ', '+');
        return !isNaN(Date.parse(normalized.includes('T') ? normalized : `${normalized}T00:00:00+05:30`));
      },
      { message: 'Invalid date format' }
    )
    .optional(),
  doctorId: objectIdSchema.optional(),
  patientId: objectIdSchema.optional(),
  status: z.enum(APPOINTMENT_STATUSES as [AppointmentStatus, ...AppointmentStatus[]]).optional(),
  page: z.coerce.number().int().min(1, 'Page must be a positive integer').default(1),
  limit: z.coerce.number().int().min(1, 'Limit must be at least 1').max(100, 'Limit cannot exceed 100').default(20),
});

export const appointmentSummaryQuerySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD').optional(),
});

export const queueTodayQuerySchema = z.object({
  doctorId: objectIdSchema.optional(),
});

export const appointmentCodeParamSchema = z.object({
  code: z
    .string()
    .trim()
    .min(4, 'Appointment code is too short')
    .max(20, 'Appointment code is too long')
    .regex(/^APT-[A-Z0-9]+$/i, 'Invalid appointment code format')
    .transform((val) => val.toUpperCase()),
});

export const checkInByCodeSchema = z.object({
  code: z
    .string()
    .trim()
    .min(4, 'Appointment code is too short')
    .max(20, 'Appointment code is too long')
    .regex(/^APT-[A-Z0-9]+$/i, 'Invalid appointment code format')
    .transform((val) => val.toUpperCase()),
});

export type BookAppointmentInput = z.infer<typeof bookAppointmentSchema>;
export type RescheduleAppointmentInput = z.infer<typeof rescheduleAppointmentSchema>;
export type CancelAppointmentInput = z.infer<typeof cancelAppointmentSchema>;
export type WalkInAppointmentInput = z.infer<typeof walkInAppointmentSchema>;
export type GetAppointmentsQuery = z.infer<typeof getAppointmentsQuerySchema>;
export type AppointmentSummaryQuery = z.infer<typeof appointmentSummaryQuerySchema>;
export type QueueTodayQuery = z.infer<typeof queueTodayQuerySchema>;
export type AppointmentCodeParam = z.infer<typeof appointmentCodeParamSchema>;
export type CheckInByCodeInput = z.infer<typeof checkInByCodeSchema>;
