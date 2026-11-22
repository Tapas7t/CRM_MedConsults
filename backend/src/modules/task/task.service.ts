import { Types } from 'mongoose';
import { Task, type ITaskDocument } from './task.model.js';
import { Patient } from '../patient/patient.model.js';
import { Lead } from '../lead/lead.model.js';
import { Doctor } from '../doctor/doctor.model.js';
import { Appointment } from '../appointment/appointment.model.js';
import { UserModel, type IUserDocument } from '../user/user.model.js';
import { Activity } from '../activity/activity.model.js';
import { notify } from '../../services/notification.service.js';
import { AppError } from '../../middleware/errorHandler.js';
import type { CreateTaskInput, UpdateTaskInput, GetTasksQuery } from './task.schemas.js';

export class TaskService {
  /**
   * Creates a new task.
   * Staff/Admin can assign to any staff, admin, or doctor.
   * Doctors can assign ONLY to themselves for their own patients.
   */
  async createTask(input: CreateTaskInput, actor: IUserDocument) {
    if (actor.role === 'patient') {
      throw new AppError(403, 'FORBIDDEN', 'Patients cannot create tasks.');
    }

    const targetAssignedTo = input.assignedTo || actor._id.toString();

    if (actor.role === 'doctor') {
      if (targetAssignedTo !== actor._id.toString()) {
        throw new AppError(403, 'FORBIDDEN', 'Doctors can only assign tasks to themselves.');
      }

      if (!input.patientId) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Doctors can only create tasks associated with patients.');
      }

      const doctor = await Doctor.findOne({ userId: actor._id, isDeleted: false });
      if (!doctor) {
        throw new AppError(403, 'FORBIDDEN', 'Doctor profile not found.');
      }

      const hasAppointment = await Appointment.exists({
        doctorId: doctor._id,
        patientId: input.patientId,
        isDeleted: false,
      });

      if (!hasAppointment) {
        throw new AppError(403, 'FORBIDDEN', 'Doctors can only create tasks for their own patients.');
      }
    } else {
      // Staff or Admin
      const assignee = await UserModel.findOne({
        _id: targetAssignedTo,
        isDeleted: false,
        role: { $in: ['staff', 'admin', 'doctor'] },
      });
      if (!assignee) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Assigned user must be an active staff, admin, or doctor.');
      }
    }

    if (input.patientId) {
      const patientExists = await Patient.exists({ _id: input.patientId, isDeleted: false });
      if (!patientExists) throw new AppError(404, 'NOT_FOUND', 'Patient record not found.');
    }

    if (input.leadId) {
      const leadExists = await Lead.exists({ _id: input.leadId, isDeleted: false });
      if (!leadExists) throw new AppError(404, 'NOT_FOUND', 'Lead record not found.');
    }

    const assignedToId = input.assignedTo
      ? new Types.ObjectId(input.assignedTo)
      : actor._id;

    const task = await Task.create({
      title: input.title,
      description: input.description,
      patientId: input.patientId ? new Types.ObjectId(input.patientId) : undefined,
      leadId: input.leadId ? new Types.ObjectId(input.leadId) : undefined,
      assignedTo: assignedToId,
      createdBy: actor._id,
      dueDate: new Date(input.dueDate),
      priority: input.priority,
      status: 'open',
    });

    // Write Activity entry on patient or lead if linked
    if (input.patientId || input.leadId) {
      const entityType = input.patientId ? 'Patient' : 'Lead';
      const entityId = (input.patientId || input.leadId)!.toString();

      await Activity.create({
        entityType,
        entityId,
        type: 'TASK_CREATED',
        actorId: actor._id,
        meta: {
          taskId: task._id.toString(),
          title: task.title,
          assignedTo: task.assignedTo.toString(),
          dueDate: task.dueDate,
          priority: task.priority,
        },
        at: new Date(),
      });
    }

    // Notify assignee if not the creator
    if (task.assignedTo.toString() !== actor._id.toString()) {
      notify(
        task.assignedTo,
        'task_assigned',
        'New Task Assigned',
        `Task "${task.title}" has been assigned to you.`,
        `/staff/tasks?tab=today`
      );
    }

    return task;
  }

  /**
   * Lists tasks with tab filtering (today, upcoming, overdue, completed) in Asia/Kolkata timezone.
   */
  async getTasks(query: GetTasksQuery, actor: IUserDocument) {
    if (actor.role === 'patient') {
      throw new AppError(403, 'FORBIDDEN', 'Patients cannot access tasks.');
    }

    const filter: Record<string, any> = { isDeleted: false };

    // Default assignedTo is the caller
    const targetAssignedTo = query.assignedTo !== undefined ? query.assignedTo : actor._id.toString();

    if (targetAssignedTo && targetAssignedTo !== 'all') {
      if (actor.role === 'doctor' && targetAssignedTo !== actor._id.toString()) {
        throw new AppError(403, 'FORBIDDEN', 'Doctors can only view tasks assigned to themselves.');
      }
      filter.assignedTo = new Types.ObjectId(targetAssignedTo);
    }

    if (query.priority) filter.priority = query.priority;
    if (query.patientId) filter.patientId = new Types.ObjectId(query.patientId);
    if (query.leadId) filter.leadId = new Types.ObjectId(query.leadId);

    // Tab boundaries in Asia/Kolkata
    const now = new Date();
    const kolkataFormatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    const todayKolkataStr = kolkataFormatter.format(now);
    const todayStartUtc = new Date(`${todayKolkataStr}T00:00:00+05:30`);
    const todayEndUtc = new Date(`${todayKolkataStr}T23:59:59.999+05:30`);

    if (query.tab === 'completed') {
      filter.status = 'completed';
    } else if (query.tab === 'overdue') {
      filter.status = 'open';
      filter.dueDate = { $lt: todayStartUtc };
    } else if (query.tab === 'today') {
      filter.status = 'open';
      filter.dueDate = { $gte: todayStartUtc, $lte: todayEndUtc };
    } else if (query.tab === 'upcoming') {
      filter.status = 'open';
      filter.dueDate = { $gt: todayEndUtc };
    }

    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const [tasks, total] = await Promise.all([
      Task.find(filter)
        .sort({ dueDate: 1, createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('assignedTo', 'name email role')
        .populate('createdBy', 'name email role')
        .populate('patientId', 'name phone patientCode')
        .populate('leadId', 'name phone stage'),
      Task.countDocuments(filter),
    ]);

    return {
      tasks,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  /**
   * Detail view for a task.
   */
  async getTaskById(id: string, actor: IUserDocument) {
    if (actor.role === 'patient') {
      throw new AppError(403, 'FORBIDDEN', 'Patients cannot access tasks.');
    }

    const task = await Task.findOne({ _id: id, isDeleted: false })
      .populate('assignedTo', 'name email role')
      .populate('createdBy', 'name email role')
      .populate('patientId', 'name phone patientCode')
      .populate('leadId', 'name phone stage');

    if (!task) {
      throw new AppError(404, 'NOT_FOUND', 'Task not found.');
    }

    if (actor.role === 'doctor') {
      const isAssignee = (task.assignedTo as any)._id?.toString() === actor._id.toString() || task.assignedTo.toString() === actor._id.toString();
      const isCreator = task.createdBy
        ? (task.createdBy as any)._id?.toString() === actor._id.toString() || task.createdBy.toString() === actor._id.toString()
        : false;
      if (!isAssignee && !isCreator) {
        throw new AppError(404, 'NOT_FOUND', 'Task not found.');
      }
    }

    return task;
  }

  /**
   * Updates a task. Assignee, creator, staff, or admin.
   */
  async updateTask(id: string, input: UpdateTaskInput, actor: IUserDocument) {
    if (actor.role === 'patient') {
      throw new AppError(403, 'FORBIDDEN', 'Patients cannot update tasks.');
    }

    const task = await Task.findOne({ _id: id, isDeleted: false });
    if (!task) {
      throw new AppError(404, 'NOT_FOUND', 'Task not found.');
    }

    const isAssignee = task.assignedTo.toString() === actor._id.toString();
    const isCreator = task.createdBy ? task.createdBy.toString() === actor._id.toString() : false;
    const isStaffOrAdmin = actor.role === 'staff' || actor.role === 'admin';

    if (!isAssignee && !isCreator && !isStaffOrAdmin) {
      throw new AppError(404, 'NOT_FOUND', 'Task not found.');
    }

    if (actor.role === 'doctor' && input.assignedTo && input.assignedTo !== actor._id.toString()) {
      throw new AppError(403, 'FORBIDDEN', 'Doctors can only assign tasks to themselves.');
    }

    const previousAssignedTo = task.assignedTo.toString();

    if (input.title !== undefined) task.title = input.title;
    if (input.description !== undefined) task.description = input.description;
    if (input.patientId !== undefined) task.patientId = input.patientId ? new Types.ObjectId(input.patientId) : undefined;
    if (input.leadId !== undefined) task.leadId = input.leadId ? new Types.ObjectId(input.leadId) : undefined;
    if (input.assignedTo !== undefined) task.assignedTo = new Types.ObjectId(input.assignedTo);
    if (input.dueDate !== undefined) task.dueDate = new Date(input.dueDate);
    if (input.priority !== undefined) task.priority = input.priority;
    if (input.status !== undefined) {
      task.status = input.status;
      task.completedAt = input.status === 'completed' ? new Date() : undefined;
    }

    await task.save();

    // Notify new assignee if changed
    if (input.assignedTo && input.assignedTo !== previousAssignedTo && input.assignedTo !== actor._id.toString()) {
      notify(
        input.assignedTo,
        'task_assigned',
        'Task Reassigned',
        `Task "${task.title}" has been assigned to you.`,
        `/tasks?tab=today`
      );
    }

    return task;
  }

  /**
   * Completes a task. Writes activity on patient or lead.
   */
  async completeTask(id: string, actor: IUserDocument) {
    const task = await Task.findOne({ _id: id, isDeleted: false });
    if (!task) {
      throw new AppError(404, 'NOT_FOUND', 'Task not found.');
    }

    const isAssignee = task.assignedTo.toString() === actor._id.toString();
    const isCreator = task.createdBy ? task.createdBy.toString() === actor._id.toString() : false;
    const isStaffOrAdmin = actor.role === 'staff' || actor.role === 'admin';

    if (!isAssignee && !isCreator && !isStaffOrAdmin) {
      throw new AppError(404, 'NOT_FOUND', 'Task not found.');
    }

    task.status = 'completed';
    task.completedAt = new Date();
    await task.save();

    if (task.patientId || task.leadId) {
      await Activity.create({
        entityType: task.patientId ? 'Patient' : 'Lead',
        entityId: (task.patientId || task.leadId)!.toString(),
        type: 'TASK_COMPLETED',
        actorId: actor._id,
        meta: { taskId: task._id.toString(), title: task.title },
        at: new Date(),
      });
    }

    return task;
  }

  /**
   * Reopens a completed task. Writes activity on patient or lead.
   */
  async reopenTask(id: string, actor: IUserDocument) {
    const task = await Task.findOne({ _id: id, isDeleted: false });
    if (!task) {
      throw new AppError(404, 'NOT_FOUND', 'Task not found.');
    }

    const isAssignee = task.assignedTo.toString() === actor._id.toString();
    const isCreator = task.createdBy ? task.createdBy.toString() === actor._id.toString() : false;
    const isStaffOrAdmin = actor.role === 'staff' || actor.role === 'admin';

    if (!isAssignee && !isCreator && !isStaffOrAdmin) {
      throw new AppError(404, 'NOT_FOUND', 'Task not found.');
    }

    task.status = 'open';
    task.completedAt = undefined;
    await task.save();

    if (task.patientId || task.leadId) {
      await Activity.create({
        entityType: task.patientId ? 'Patient' : 'Lead',
        entityId: (task.patientId || task.leadId)!.toString(),
        type: 'TASK_REOPENED',
        actorId: actor._id,
        meta: { taskId: task._id.toString(), title: task.title },
        at: new Date(),
      });
    }

    return task;
  }

  /**
   * Soft deletes a task.
   */
  async deleteTask(id: string, actor: IUserDocument) {
    const task = await Task.findOne({ _id: id, isDeleted: false });
    if (!task) {
      throw new AppError(404, 'NOT_FOUND', 'Task not found.');
    }

    const isAssignee = task.assignedTo.toString() === actor._id.toString();
    const isCreator = task.createdBy ? task.createdBy.toString() === actor._id.toString() : false;
    const isStaffOrAdmin = actor.role === 'staff' || actor.role === 'admin';

    if (!isAssignee && !isCreator && !isStaffOrAdmin) {
      throw new AppError(404, 'NOT_FOUND', 'Task not found.');
    }

    task.isDeleted = true;
    task.deletedAt = new Date();
    await task.save();

    return { message: 'Task deleted successfully.' };
  }
}

export const taskService = new TaskService();
