import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { validate } from '../../middleware/validate.js';
import { AppError } from '../../middleware/errorHandler.js';
import { setupController } from './setup.controller.js';
import { setupAdminSchema } from './setup.schemas.js';

export const setupRouter = Router();

const setupLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: (_req) =>
    process.env.RATE_LIMIT_MAX_SETUP
      ? parseInt(process.env.RATE_LIMIT_MAX_SETUP, 10)
      : process.env.NODE_ENV === 'test'
      ? 100
      : 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (_req, _res, next) => {
    next(
      new AppError(
        429,
        'RATE_LIMIT_EXCEEDED',
        'Too many setup attempts. Please try again later.'
      )
    );
  },
});

setupRouter.get('/status', setupController.getStatus);
setupRouter.post('/admin', setupLimiter, validate(setupAdminSchema), setupController.createAdmin);
