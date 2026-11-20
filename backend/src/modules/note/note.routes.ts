import { Router } from 'express';
import { requireAuth } from '../../middleware/requireAuth.js';
import { roleGuard } from '../../middleware/roleGuard.js';
import { validate } from '../../middleware/validate.js';
import { createNoteSchema, updateNoteSchema, getNotesQuerySchema, noteIdParamSchema } from './note.schemas.js';
import {
  createNoteHandler,
  getNotesHandler,
  getMySharedNotesHandler,
  getNoteByIdHandler,
  updateNoteHandler,
  finaliseNoteHandler,
  deleteNoteHandler,
} from './note.controller.js';

const router = Router();

router.use(requireAuth);

// GET /notes/mine - patient shortcut for shared notes
router.get('/mine', roleGuard('patient'), validate(getNotesQuerySchema, 'query'), getMySharedNotesHandler);

// GET /notes?patientId= - role-based visibility
router.get('/', validate(getNotesQuerySchema, 'query'), getNotesHandler);

// POST /notes - doctors, staff, admin
router.post('/', roleGuard('doctor', 'staff', 'admin'), validate(createNoteSchema), createNoteHandler);

// GET /notes/:id
router.get('/:id', validate(noteIdParamSchema, 'params'), getNoteByIdHandler);

// PATCH /notes/:id - draft edit by author
router.patch('/:id', validate({ params: noteIdParamSchema, body: updateNoteSchema }), updateNoteHandler);

// POST /notes/:id/finalise - lock note by author
router.post('/:id/finalise', validate(noteIdParamSchema, 'params'), finaliseNoteHandler);

// DELETE /notes/:id - soft delete by author for drafts only
router.delete('/:id', validate(noteIdParamSchema, 'params'), deleteNoteHandler);

export const noteRouter = router;
