import { Router } from 'express';
import { requireAuth } from '../../middleware/requireAuth.js';
import { validate } from '../../middleware/validate.js';
import { getNotificationsQuerySchema, notificationIdParamSchema } from './notification.schemas.js';
import {
  getNotificationsHandler,
  markAsReadHandler,
  markAllAsReadHandler,
  deleteNotificationHandler,
} from './notification.controller.js';

const router = Router();

router.use(requireAuth);

router.get('/', validate(getNotificationsQuerySchema, 'query'), getNotificationsHandler);
router.patch('/:id/read', validate(notificationIdParamSchema, 'params'), markAsReadHandler);
router.post('/read-all', markAllAsReadHandler);
router.delete('/:id', validate(notificationIdParamSchema, 'params'), deleteNotificationHandler);

export const notificationRouter = router;
