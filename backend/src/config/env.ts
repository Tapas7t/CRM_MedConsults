import dotenv from 'dotenv';
import path from 'path';
import { z } from 'zod';

// Load .env
dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config();

export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z
      .string()
      .default('5000')
      .transform((val) => parseInt(val, 10))
      .pipe(z.number().min(1).max(65535)),
    MONGODB_URI: z
      .string()
      .min(1, 'MONGODB_URI is required')
      .refine(
        (val) => val !== 'PASTE_MY_URI_HERE',
        'MONGODB_URI cannot be placeholder text "PASTE_MY_URI_HERE". Please fill in your MongoDB connection string in backend/.env.'
      ),
    MONGODB_URI_TEST: z
      .string()
      .optional()
      .transform((val) => (val && val.trim() ? val.trim() : undefined))
      .refine(
        (val) => val !== 'PASTE_MY_URI_HERE',
        'MONGODB_URI_TEST cannot be placeholder text "PASTE_MY_URI_HERE". Please fill in your test MongoDB connection string in backend/.env.'
      ),
    JWT_ACCESS_SECRET: z
      .string()
      .min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
    JWT_ACCESS_EXPIRES_IN: z
      .string()
      .min(1, 'JWT_ACCESS_EXPIRES_IN is required')
      .default('15m'),
    JWT_REFRESH_EXPIRES_IN: z
      .string()
      .min(1, 'JWT_REFRESH_EXPIRES_IN is required')
      .default('7d'),
    REFRESH_TOKEN_DAYS: z
      .string()
      .optional()
      .default('30')
      .transform((val) => parseInt(val, 10))
      .pipe(z.number().int().min(1)),
    REFRESH_GRACE_SECONDS: z
      .string()
      .optional()
      .default('15')
      .transform((val) => parseInt(val, 10))
      .pipe(z.number().int().min(0)),
    CLIENT_URL: z.string().url('CLIENT_URL must be a valid URL'),
    CORS_ORIGINS: z
      .string()
      .min(1, 'CORS_ORIGINS is required')
      .transform((val) =>
        val
          .split(',')
          .map((origin) => origin.trim())
          .filter(Boolean)
      ),
    EMAIL_PROVIDER: z.enum(['smtp', 'brevo_api']).default('smtp'),
    BREVO_API_KEY: z
      .string()
      .optional()
      .transform((val) => (val && val.trim() ? val.trim() : undefined)),
    SMTP_HOST: z.string().optional(),
    SMTP_PORT: z
      .string()
      .optional()
      .transform((val) => (val ? parseInt(val, 10) : undefined)),
    SMTP_USER: z.string().optional(),
    SMTP_PASS: z.string().optional(),
    EMAIL_FROM: z.string().optional(),
    DEMO_MODE: z
      .preprocess((val) => {
        if (typeof val === 'boolean') return val;
        if (typeof val === 'string') return val.toLowerCase() === 'true' || val === '1';
        return false;
      }, z.boolean())
      .default(false),
    REMINDERS_ENABLED: z
      .preprocess((val) => {
        if (typeof val === 'boolean') return val;
        if (typeof val === 'string') return val.toLowerCase() === 'true' || val === '1';
        return false;
      }, z.boolean())
      .default(false),
    SETUP_TOKEN: z
      .string()
      .optional()
      .transform((val) => (val && val.trim() ? val.trim() : undefined))
      .refine((val) => val === undefined || val.length >= 32, {
        message: 'SETUP_TOKEN must be at least 32 characters when set',
      }),
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV === 'test' && !data.MONGODB_URI_TEST) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'MONGODB_URI_TEST is required when NODE_ENV=test',
        path: ['MONGODB_URI_TEST'],
      });
    }
    if (data.NODE_ENV === 'production') {
      if (data.EMAIL_PROVIDER === 'brevo_api') {
        if (!data.BREVO_API_KEY) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'BREVO_API_KEY is required in production when EMAIL_PROVIDER is brevo_api',
            path: ['BREVO_API_KEY'],
          });
        }
      } else {
        if (!data.SMTP_HOST) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'SMTP_HOST is required in production',
            path: ['SMTP_HOST'],
          });
        }
        if (!data.SMTP_PORT) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'SMTP_PORT is required in production',
            path: ['SMTP_PORT'],
          });
        }
        if (!data.SMTP_USER) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'SMTP_USER is required in production',
            path: ['SMTP_USER'],
          });
        }
        if (!data.SMTP_PASS) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'SMTP_PASS is required in production',
            path: ['SMTP_PASS'],
          });
        }
      }
      if (!data.EMAIL_FROM) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'EMAIL_FROM is required in production',
          path: ['EMAIL_FROM'],
        });
      }
    }
  });

export type Env = z.infer<typeof envSchema>;

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('❌ Invalid environment variables:');
  parsed.error.issues.forEach((issue) => {
    console.error(`  - ${issue.path.join('.')}: ${issue.message}`);
  });
  process.exit(1);
}

export const env = parsed.data;
