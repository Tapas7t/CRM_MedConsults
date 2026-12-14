import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { env } from '../../config/env.js';
import { authController } from './auth.controller.js';
import { validate } from '../../middleware/validate.js';
import { AppError } from '../../middleware/errorHandler.js';
import {
  registerSchema,
  registerDoctorSchema,
  verifyEmailSchema,
  resendVerificationSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  demoLoginSchema,
} from './auth.schemas.js';

export const authRouter = Router();

authRouter.use((req, res, next) => {
  const startNs = process.hrtime.bigint();
  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - startNs) / 1e6;
    const pathOnly = req.originalUrl.split('?')[0];
    console.log(
      `[auth] ${req.method} ${pathOnly} status=${res.statusCode} durationMs=${durationMs.toFixed(1)}`
    );
  });
  next();
});

// 1. General auth rate limiter: 10 per minute per IP, skipping successful requests and exempting session probes
const authLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: (_req) =>
    process.env.RATE_LIMIT_MAX_AUTH
      ? parseInt(process.env.RATE_LIMIT_MAX_AUTH, 10)
      : process.env.NODE_ENV === 'test'
      ? 1000
      : process.env.NODE_ENV === 'development' || env.NODE_ENV === 'development'
      ? 100
      : 10,
  skipSuccessfulRequests: true,
  skip: (req) => req.path === '/refresh' || req.path === '/logout',
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (_req, _res, next) => {
    next(new AppError(429, 'RATE_LIMIT_EXCEEDED', 'Too many requests. Please try again later.'));
  },
});

// 2. Sensitive endpoint rate limiter for email triggering endpoints: 5 per 15 minutes per IP
const sensitiveLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: (_req) =>
    process.env.RATE_LIMIT_MAX_SENSITIVE
      ? parseInt(process.env.RATE_LIMIT_MAX_SENSITIVE, 10)
      : process.env.NODE_ENV === 'test'
      ? 1000
      : 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (_req, _res, next) => {
    next(
      new AppError(
        429,
        'RATE_LIMIT_EXCEEDED',
        'Too many requests for this operation. Please try again later.'
      )
    );
  },
});

authRouter.use(authLimiter);

authRouter.post('/register', validate(registerSchema), authController.register);
authRouter.post('/register-doctor', validate(registerDoctorSchema), authController.registerDoctor);
authRouter.post('/verify-email', validate(verifyEmailSchema), authController.verifyEmail);
authRouter.post(
  '/resend-verification',
  sensitiveLimiter,
  validate(resendVerificationSchema),
  authController.resendVerification
);
authRouter.post('/login', validate(loginSchema), authController.login);
authRouter.post('/refresh', authController.refresh);
authRouter.post('/logout', authController.logout);
authRouter.post(
  '/forgot-password',
  sensitiveLimiter,
  validate(forgotPasswordSchema),
  authController.forgotPassword
);
authRouter.post('/reset-password', sensitiveLimiter, validate(resetPasswordSchema), authController.resetPassword);

// 3. Demo login rate limiter: 10 per minute per IP
const demoLoginLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: (_req) =>
    process.env.RATE_LIMIT_MAX_DEMO
      ? parseInt(process.env.RATE_LIMIT_MAX_DEMO, 10)
      : process.env.NODE_ENV === 'test'
      ? 1000
      : 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (_req, _res, next) => {
    next(new AppError(429, 'RATE_LIMIT_EXCEEDED', 'Too many demo login requests. Please try again later.'));
  },
});

authRouter.post('/demo-login', demoLoginLimiter, validate(demoLoginSchema), authController.demoLogin);
