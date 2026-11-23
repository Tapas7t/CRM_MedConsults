import { Types } from 'mongoose';
import { Note, type INoteDocument } from './note.model.js';
import { Patient } from '../patient/patient.model.js';
import { Doctor } from '../doctor/doctor.model.js';
import { Appointment } from '../appointment/appointment.model.js';
import { Activity } from '../activity/activity.model.js';
import { AuditLog } from '../auditLog/auditLog.model.js';
import { type IUserDocument } from '../user/user.model.js';
import { AppError } from '../../middleware/errorHandler.js';
import type { CreateNoteInput, UpdateNoteInput, GetNotesQuery } from './note.schemas.js';

export class NoteService {
  /**
   * Creates a note.
   * Doctors may create clinical, shared, or internal notes ONLY for patients they have an appointment with.
   * Staff and admin may create ONLY internal notes.
   */
  async createNote(input: CreateNoteInput, actor: IUserDocument, ip?: string) {
    if (actor.role === 'patient') {
      throw new AppError(403, 'FORBIDDEN', 'Patients cannot create consultation or internal notes.');
    }

    const patient = await Patient.findOne({ _id: input.patientId, isDeleted: false });
    if (!patient) {
      throw new AppError(404, 'NOT_FOUND', 'Patient record not found.');
    }

    if (actor.role === 'doctor') {
      const doctor = await Doctor.findOne({ userId: actor._id, isDeleted: false });
      if (!doctor) {
        throw new AppError(403, 'FORBIDDEN', 'Doctor profile not found.');
      }

      // Check doctor has at least one active or historical appointment with this patient
      const hasAppointment = await Appointment.exists({
        doctorId: doctor._id,
        patientId: patient._id,
        isDeleted: false,
      });

      if (!hasAppointment) {
        throw new AppError(
          403,
          'FORBIDDEN',
          'Doctors can only create notes for patients they have an appointment with.'
        );
      }

      // If appointmentId is provided, verify it belongs to this patient and doctor
      if (input.appointmentId) {
        const apt = await Appointment.findOne({
          _id: input.appointmentId,
          patientId: patient._id,
          doctorId: doctor._id,
          isDeleted: false,
        });
        if (!apt) {
          throw new AppError(
            400,
            'INVALID_REQUEST',
            'Specified appointment does not belong to this patient and doctor.'
          );
        }
      }
    } else if (actor.role === 'staff' || actor.role === 'admin') {
      // Staff and admin can only create internal notes
      if (input.visibility !== 'internal') {
        throw new AppError(403, 'FORBIDDEN', 'Staff and admin may only create internal notes.');
      }

      if (input.appointmentId) {
        const apt = await Appointment.findOne({
          _id: input.appointmentId,
          patientId: patient._id,
          isDeleted: false,
        });
        if (!apt) {
          throw new AppError(400, 'INVALID_REQUEST', 'Specified appointment does not belong to this patient.');
        }
      }
    }

    if (input.amends) {
      const originalNote = await Note.findOne({ _id: input.amends, isDeleted: false });
      if (!originalNote) {
        throw new AppError(400, 'INVALID_REQUEST', 'Original note to amend not found.');
      }
    }

    const note = await Note.create({
      patientId: patient._id,
      appointmentId: input.appointmentId ? new Types.ObjectId(input.appointmentId) : undefined,
      authorId: actor._id,
      body: input.body,
      visibility: input.visibility,
      isDraft: input.isDraft ?? false,
      finalisedAt: !input.isDraft ? new Date() : undefined,
      amends: input.amends ? new Types.ObjectId(input.amends) : undefined,
    });

    // Audit log every create of clinical and shared notes
    if (note.visibility === 'clinical' || note.visibility === 'shared') {
      await AuditLog.create({
        actorId: actor._id,
        role: actor.role,
        action: 'NOTE_CREATED',
        entityType: 'Note',
        entityId: note._id.toString(),
        ip,
        meta: { visibility: note.visibility, patientId: patient._id.toString(), isDraft: note.isDraft },
        at: new Date(),
      });
    }

    // Activities entry (without note text) for shared or finalised notes
    if (note.visibility === 'shared' || !note.isDraft) {
      await Activity.create({
        entityType: 'Patient',
        entityId: patient._id.toString(),
        type: 'NOTE_CREATED',
        actorId: actor._id,
        meta: {
          noteId: note._id.toString(),
          visibility: note.visibility,
          isDraft: note.isDraft,
        },
        at: new Date(),
      });
    }

    return note;
  }

  /**
   * Retrieves notes for a patient according to role visibility boundaries.
   * Clinical: only author doctor.
   * Shared: author doctor, and shared patient (non-draft only).
   * Internal: doctor with appointment access, staff, admin.
   */
  async getNotesForPatient(patientId: string, query: GetNotesQuery, actor: IUserDocument, ip?: string) {
    const patient = await Patient.findOne({ _id: patientId, isDeleted: false });
    if (!patient) {
      throw new AppError(404, 'NOT_FOUND', 'Patient record not found.');
    }

    const filter: Record<string, any> = {
      patientId: patient._id,
      isDeleted: false,
    };

    if (actor.role === 'patient') {
      // Patient must own this record
      if (!patient.userId || patient.userId.toString() !== actor._id.toString()) {
        throw new AppError(404, 'NOT_FOUND', 'Patient record not found.');
      }
      filter.visibility = 'shared';
      filter.isDraft = false;
    } else if (actor.role === 'doctor') {
      const doctor = await Doctor.findOne({ userId: actor._id, isDeleted: false });
      if (!doctor) {
        throw new AppError(404, 'NOT_FOUND', 'Doctor record not found.');
      }

      const hasAppointment = await Appointment.exists({
        doctorId: doctor._id,
        patientId: patient._id,
        isDeleted: false,
      });

      if (!hasAppointment) {
        throw new AppError(404, 'NOT_FOUND', 'Patient record not found.');
      }

      // Doctor sees notes they authored + internal notes
      filter.$or = [
        { authorId: actor._id },
        { visibility: 'internal' },
      ];
    } else {
      // Staff and Admin see ONLY internal notes
      filter.visibility = 'internal';
    }

    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const [notes, total] = await Promise.all([
      Note.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('authorId', 'name role'),
      Note.countDocuments(filter),
    ]);

    // Audit log read of clinical and shared notes
    for (const n of notes) {
      if (n.visibility === 'clinical' || n.visibility === 'shared') {
        await AuditLog.create({
          actorId: actor._id,
          role: actor.role,
          action: 'NOTE_READ',
          entityType: 'Note',
          entityId: n._id.toString(),
          ip,
          at: new Date(),
        });
      }
    }

    return {
      notes,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  /**
   * Patient: GET /notes/mine returns shared non-draft consultation notes.
   */
  async getMySharedNotes(query: GetNotesQuery, actor: IUserDocument, ip?: string) {
    if (actor.role !== 'patient') {
      throw new AppError(403, 'FORBIDDEN', 'Only patients can access their personal shared notes via this route.');
    }

    const patient = await Patient.findOne({ userId: actor._id, isDeleted: false });
    if (!patient) {
      return { notes: [], pagination: { total: 0, page: 1, limit: query.limit || 20, totalPages: 1 } };
    }

    return await this.getNotesForPatient(patient._id.toString(), query, actor, ip);
  }

  /**
   * Doctor: GET /notes?author=me
   * Lists the doctor's own authored notes across patients with filters for draft/finalised,
   * visibility, patient, and date range. Sorted newest first.
   * A request returning clinical or shared notes writes one audit log entry with the count.
   */
  async getDoctorAuthoredNotes(query: GetNotesQuery, actor: IUserDocument, ip?: string) {
    if (actor.role !== 'doctor') {
      throw new AppError(403, 'FORBIDDEN', 'Only doctors can access authored notes with author=me.');
    }

    const filter: Record<string, any> = {
      authorId: actor._id,
      isDeleted: false,
    };

    if (query.patientId) {
      filter.patientId = new Types.ObjectId(query.patientId);
    }

    if (query.status === 'draft' || query.isDraft === true) {
      filter.isDraft = true;
    } else if (query.status === 'finalised' || query.isDraft === false) {
      filter.isDraft = false;
    }

    if (query.visibility) {
      filter.visibility = query.visibility;
    }

    const dateFilter: Record<string, any> = {};
    if (query.from) {
      const fromDate = new Date(query.from);
      if (!isNaN(fromDate.getTime())) {
        dateFilter.$gte = fromDate;
      }
    }
    if (query.to) {
      const toDate = new Date(query.to);
      if (!isNaN(toDate.getTime())) {
        if (/^\d{4}-\d{2}-\d{2}$/.test(query.to)) {
          toDate.setUTCHours(23, 59, 59, 999);
        }
        dateFilter.$lte = toDate;
      }
    }
    if (Object.keys(dateFilter).length > 0) {
      filter.createdAt = dateFilter;
    }

    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const [notes, total] = await Promise.all([
      Note.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('patientId', 'name patientCode dob gender phone')
        .populate('appointmentId', 'appointmentCode start end status')
        .populate('authorId', 'name role')
        .populate('amends', 'createdAt finalisedAt isDraft body'),
      Note.countDocuments(filter),
    ]);

    // Audit log: a list request that returns clinical or shared notes writes ONE audit log entry with the count (no note text in the log)
    const sensitiveCount = notes.filter((n) => n.visibility === 'clinical' || n.visibility === 'shared').length;
    if (sensitiveCount > 0) {
      await AuditLog.create({
        actorId: actor._id,
        role: actor.role,
        action: 'NOTES_LIST_READ',
        entityType: 'Note',
        entityId: actor._id.toString(),
        ip,
        meta: { count: sensitiveCount },
        at: new Date(),
      });
    }

    return {
      notes,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  /**
   * Detail view with visibility enforcement. Returns 404 if caller cannot see it.
   */
  async getNoteById(id: string, actor: IUserDocument, ip?: string) {
    const note = await Note.findOne({ _id: id, isDeleted: false }).populate('authorId', 'name role');
    if (!note) {
      throw new AppError(404, 'NOT_FOUND', 'Note not found.');
    }

    const isAuthor = note.authorId._id.toString() === actor._id.toString();

    if (note.visibility === 'clinical') {
      // Only the author doctor
      if (!isAuthor) {
        throw new AppError(404, 'NOT_FOUND', 'Note not found.');
      }
    } else if (note.visibility === 'shared') {
      // Author doctor or the linked patient (when not a draft)
      if (isAuthor) {
        // allowed
      } else if (actor.role === 'patient') {
        const patient = await Patient.findOne({ userId: actor._id, isDeleted: false });
        if (!patient || patient._id.toString() !== note.patientId.toString() || note.isDraft) {
          throw new AppError(404, 'NOT_FOUND', 'Note not found.');
        }
      } else {
        // Staff, admin, and other doctors cannot view shared consultation notes
        throw new AppError(404, 'NOT_FOUND', 'Note not found.');
      }
    } else if (note.visibility === 'internal') {
      if (actor.role === 'patient') {
        throw new AppError(404, 'NOT_FOUND', 'Note not found.');
      } else if (actor.role === 'doctor' && !isAuthor) {
        const doctor = await Doctor.findOne({ userId: actor._id, isDeleted: false });
        const hasApt = doctor
          ? await Appointment.exists({ doctorId: doctor._id, patientId: note.patientId, isDeleted: false })
          : false;
        if (!hasApt) {
          throw new AppError(404, 'NOT_FOUND', 'Note not found.');
        }
      }
    }

    if (note.visibility === 'clinical' || note.visibility === 'shared') {
      await AuditLog.create({
        actorId: actor._id,
        role: actor.role,
        action: 'NOTE_READ',
        entityType: 'Note',
        entityId: note._id.toString(),
        ip,
        at: new Date(),
      });
    }

    return note;
  }

  /**
   * Updates a note. Only author, and only while isDraft is true.
   */
  async updateNote(id: string, input: UpdateNoteInput, actor: IUserDocument) {
    const note = await Note.findOne({ _id: id, isDeleted: false });
    if (!note) {
      throw new AppError(404, 'NOT_FOUND', 'Note not found.');
    }

    if (note.authorId.toString() !== actor._id.toString()) {
      throw new AppError(404, 'NOT_FOUND', 'Note not found.');
    }

    if (!note.isDraft) {
      throw new AppError(400, 'INVALID_REQUEST', 'Finalised notes cannot be edited. Create an amending note instead.');
    }

    if (input.visibility && input.visibility !== 'internal' && actor.role !== 'doctor') {
      throw new AppError(403, 'FORBIDDEN', 'Staff and admin may only create internal notes.');
    }

    if (input.body !== undefined) note.body = input.body;
    if (input.visibility !== undefined) note.visibility = input.visibility;
    if (input.isDraft !== undefined) note.isDraft = input.isDraft;

    await note.save();
    return note;
  }

  /**
   * Finalises a note, locking it against any further edits.
   */
  async finaliseNote(id: string, actor: IUserDocument, ip?: string) {
    const note = await Note.findOne({ _id: id, isDeleted: false });
    if (!note) {
      throw new AppError(404, 'NOT_FOUND', 'Note not found.');
    }

    if (note.authorId.toString() !== actor._id.toString()) {
      throw new AppError(404, 'NOT_FOUND', 'Note not found.');
    }

    if (!note.isDraft) {
      throw new AppError(400, 'INVALID_REQUEST', 'Note is already finalised.');
    }

    note.isDraft = false;
    note.finalisedAt = new Date();
    await note.save();

    if (note.visibility === 'clinical' || note.visibility === 'shared') {
      await AuditLog.create({
        actorId: actor._id,
        role: actor.role,
        action: 'NOTE_FINALISED',
        entityType: 'Note',
        entityId: note._id.toString(),
        ip,
        at: new Date(),
      });
    }

    await Activity.create({
      entityType: 'Patient',
      entityId: note.patientId.toString(),
      type: 'NOTE_FINALISED',
      actorId: actor._id,
      meta: { noteId: note._id.toString(), visibility: note.visibility },
      at: new Date(),
    });

    return note;
  }

  /**
   * Deletes a note (soft delete).
   * For internal administrative notes: staff, admin, or author can delete.
   * For clinical/shared notes: strictly restricted to the author's own drafts.
   */
  async deleteNote(id: string, actor: IUserDocument, ip?: string) {
    const note = await Note.findOne({ _id: id, isDeleted: false });
    if (!note) {
      throw new AppError(404, 'NOT_FOUND', 'Note not found.');
    }

    if (note.visibility === 'internal') {
      if (actor.role === 'patient') {
        throw new AppError(404, 'NOT_FOUND', 'Note not found.');
      }
      const isAuthor = note.authorId.toString() === actor._id.toString();
      const isStaffOrAdmin = actor.role === 'staff' || actor.role === 'admin';
      if (!isAuthor && !isStaffOrAdmin) {
        throw new AppError(404, 'NOT_FOUND', 'Note not found.');
      }
    } else {
      if (note.authorId.toString() !== actor._id.toString()) {
        throw new AppError(404, 'NOT_FOUND', 'Note not found.');
      }

      if (!note.isDraft) {
        throw new AppError(400, 'INVALID_REQUEST', 'Finalised notes cannot be deleted.');
      }
    }

    note.isDeleted = true;
    note.deletedAt = new Date();
    await note.save();

    if (note.visibility === 'clinical' || note.visibility === 'shared') {
      await AuditLog.create({
        actorId: actor._id,
        role: actor.role,
        action: 'NOTE_DELETED',
        entityType: 'Note',
        entityId: note._id.toString(),
        ip,
        at: new Date(),
      });
    }

    return { message: note.visibility === 'internal' ? 'Internal note deleted successfully.' : 'Draft note deleted successfully.' };
  }
}

export const noteService = new NoteService();
