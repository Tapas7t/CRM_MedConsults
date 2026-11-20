import { Router } from 'express';
import { requireAuth } from '../../middleware/requireAuth.js';
import { roleGuard } from '../../middleware/roleGuard.js';
import { validate } from '../../middleware/validate.js';
import { createTaskSchema, updateTaskSchema, getTasksQuerySchema, taskIdParamSchema } from './task.schemas.js';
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
router.get('/:id', validate(taskIdParamSchema, 'params'), getTaskByIdHandler);
router.patch('/:id', validate({ params: taskIdParamSchema, body: updateTaskSchema }), updateTaskHandler);
router.post('/:id/complete', validate(taskIdParamSchema, 'params'), completeTaskHandler);
router.post('/:id/reopen', validate(taskIdParamSchema, 'params'), reopenTaskHandler);
router.delete('/:id', validate(taskIdParamSchema, 'params'), deleteTaskHandler);

export const taskRouter = router;
