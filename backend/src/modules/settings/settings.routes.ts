import { Router } from 'express';
import { requireAuth } from '../../middleware/requireAuth.js';
import { roleGuard } from '../../middleware/roleGuard.js';
import { validate } from '../../middleware/validate.js';
import { updateSettingsSchema } from './settings.schemas.js';
import {
  getPublicSettingsHandler,
  getSettingsHandler,
  updateSettingsHandler,
} from './settings.controller.js';

const router = Router();

// Public: GET /settings/public
router.get('/public', getPublicSettingsHandler);

// Admin: GET /settings
router.get('/', requireAuth, roleGuard('admin'), getSettingsHandler);

// Admin: PUT /settings
router.put(
  '/',
  requireAuth,
  roleGuard('admin'),
  validate(updateSettingsSchema),
  updateSettingsHandler
);

export const settingsRoutes = router;
