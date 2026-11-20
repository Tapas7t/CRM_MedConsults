import { Router } from 'express';
import { requireAuth } from '../../middleware/requireAuth.js';
import { roleGuard } from '../../middleware/roleGuard.js';
import { validate } from '../../middleware/validate.js';
import { createTaskSchema, updateTaskSchema, getTasksQuerySchema } from './task.schemas.js';
import {
  createTaskHandler,
  getTasksHandler,
  getTaskByIdHandler,
  updateTaskHandler,
  completeTaskHandler,
  reopenTaskHandler,
  deleteTaskHandler,
} from './task.controller.js';

const router = Router();

router.use(requireAuth);
router.use(roleGuard('doctor', 'staff', 'admin'));

router.get('/', validate(getTasksQuerySchema, 'query'), getTasksHandler);
router.post('/', validate(createTaskSchema), createTaskHandler);
router.get('/:id', getTaskByIdHandler);
router.patch('/:id', validate(updateTaskSchema), updateTaskHandler);
router.post('/:id/complete', completeTaskHandler);
router.post('/:id/reopen', reopenTaskHandler);
router.delete('/:id', deleteTaskHandler);

export const taskRouter = router;
