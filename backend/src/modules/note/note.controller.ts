import { Request, Response } from 'express';
import { noteService } from './note.service.js';

export async function createNoteHandler(req: Request, res: Response) {
  const actor = req.user!;
  const ip = req.ip || req.socket.remoteAddress;
  const note = await noteService.createNote(req.body, actor, ip);
  res.status(201).json({ success: true, data: { note } });
}

export async function getNotesHandler(req: Request, res: Response) {
  const actor = req.user!;
  const ip = req.ip || req.socket.remoteAddress;
  const patientId = req.query.patientId as string | undefined;
  const author = req.query.author as string | undefined;

  if (author === 'me') {
    if (actor.role !== 'doctor') {
      return res.status(403).json({
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: 'Only doctors can access their authored notes with author=me.',
        },
      });
    }
    const data = await noteService.getDoctorAuthoredNotes(req.query as any, actor, ip);
    return res.status(200).json({ success: true, data });
  }

  if (patientId) {
    const data = await noteService.getNotesForPatient(patientId, req.query as any, actor, ip);
    return res.status(200).json({ success: true, data });
  }

  // If patient, default to own shared notes
  if (actor.role === 'patient') {
    const data = await noteService.getMySharedNotes(req.query as any, actor, ip);
    return res.status(200).json({ success: true, data });
  }

  // For other roles requiring patientId or author=me
  return res.status(400).json({
    success: false,
    error: {
      code: 'VALIDATION_ERROR',
      message: 'patientId or author=me query parameter is required.',
    },
  });
}

export async function getMySharedNotesHandler(req: Request, res: Response) {
  const actor = req.user!;
  const ip = req.ip || req.socket.remoteAddress;
  const data = await noteService.getMySharedNotes(req.query as any, actor, ip);
  res.status(200).json({ success: true, data });
}

export async function getNoteByIdHandler(req: Request, res: Response) {
  const actor = req.user!;
  const ip = req.ip || req.socket.remoteAddress;
  const note = await noteService.getNoteById(req.params.id as string, actor, ip);
  res.status(200).json({ success: true, data: { note } });
}

export async function updateNoteHandler(req: Request, res: Response) {
  const actor = req.user!;
  const note = await noteService.updateNote(req.params.id as string, req.body, actor);
  res.status(200).json({ success: true, data: { note } });
}

export async function finaliseNoteHandler(req: Request, res: Response) {
  const actor = req.user!;
  const ip = req.ip || req.socket.remoteAddress;
  const note = await noteService.finaliseNote(req.params.id as string, actor, ip);
  res.status(200).json({ success: true, data: { note } });
}

export async function deleteNoteHandler(req: Request, res: Response) {
  const actor = req.user!;
  const ip = req.ip || req.socket.remoteAddress;
  const data = await noteService.deleteNote(req.params.id as string, actor, ip);
  res.status(200).json({ success: true, data });
}
