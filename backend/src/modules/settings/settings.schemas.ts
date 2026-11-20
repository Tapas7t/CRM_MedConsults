import { z } from 'zod';

export const updateSettingsSchema = z.object({
  clinicName: z.string().min(1, 'Clinic name is required').max(100).optional(),
  address: z.string().min(1, 'Address is required').max(250).optional(),
  phone: z.string().min(1, 'Phone is required').max(25).optional(),
  email: z.string().email('Invalid clinic email address').optional(),
  workingHours: z.string().min(1, 'Working hours is required').max(200).optional(),
  cancellationWindowHours: z.number().int().min(0, 'Cancellation window cannot be negative').max(48, 'Cancellation window cannot exceed 48 hours').optional(),
  maxBookingDaysAhead: z.number().int().min(1, 'Booking days ahead must be at least 1').max(90, 'Booking days ahead cannot exceed 90 days').optional(),
});

export type UpdateSettingsInput = z.infer<typeof updateSettingsSchema>;
