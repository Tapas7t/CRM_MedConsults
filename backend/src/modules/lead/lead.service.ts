import { Types } from 'mongoose';
import { Lead, type ILeadDocument } from './lead.model.js';
import { LeadStageModel, type ILeadStageDocument } from './leadStage.model.js';
import { Patient } from '../patient/patient.model.js';
import { Activity } from '../activity/activity.model.js';
import { AuditLog } from '../auditLog/auditLog.model.js';
import { type IUserDocument } from '../user/user.model.js';
import { normalizePhone } from '../../utils/phone.js';
import { generatePatientCode } from '../../utils/patientCode.js';
import { notify, notifyStaffMembers } from '../../services/notification.service.js';
import { AppError } from '../../middleware/errorHandler.js';
import { LEAD_STAGES, DEFAULT_LEAD_STAGES } from '../../types/index.js';
import type {
  CreateLeadInput,
  UpdateLeadInput,
  ChangeLeadStageInput,
  GetLeadsQuery,
  PublicEnquiryInput,
  CreateLeadStageInput,
  UpdateLeadStageInput,
  ReorderLeadStagesInput,
} from './lead.schemas.js';

export class LeadService {
  /**
   * Fetch active lead stages ordered by `order: 1`.
   * Seeds default system stages if database is empty.
   */
  async getStages() {
    const count = await LeadStageModel.countDocuments({ isDeleted: false });
    if (count === 0) {
      for (const s of DEFAULT_LEAD_STAGES) {
        await LeadStageModel.updateOne(
          { key: s.key },
          { $setOnInsert: { ...s, isDeleted: false } },
          { upsert: true }
        );
      }
    }
    return LeadStageModel.find({ isDeleted: false }).sort({ order: 1 });
  }

  /**
   * Create a new custom lead stage.
   */
  async createStage(input: CreateLeadStageInput, actor: IUserDocument) {
    const rawKey = input.title
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');
    const key = rawKey || `stage_${Date.now()}`;

    const existing = await LeadStageModel.findOne({ key, isDeleted: false });
    if (existing) {
      throw new AppError(409, 'CONFLICT', `A stage with key "${key}" already exists.`);
    }

    const last = await LeadStageModel.findOne({ isDeleted: false }).sort({ order: -1 });
    const order = last ? last.order + 1 : 0;

    const stage = await LeadStageModel.create({
      key,
      title: input.title.trim(),
      dotColor: input.dotColor || '#3FA396',
      order,
      isSystem: false,
      isDeleted: false,
    });

    await Activity.create({
      entityType: 'Lead',
      entityId: stage._id.toString(),
      type: 'LEAD_STAGE_CREATED',
      actorId: actor._id,
      meta: { key: stage.key, title: stage.title },
      at: new Date(),
    });

    return stage;
  }

  /**
   * Update stage title, dotColor, or order.
   */
  async updateStage(id: string, input: UpdateLeadStageInput, _actor: IUserDocument) {
    const filter = Types.ObjectId.isValid(id) ? { _id: id, isDeleted: false } : { key: id, isDeleted: false };
    const stage = await LeadStageModel.findOne(filter);
    if (!stage) {
      throw new AppError(404, 'NOT_FOUND', 'Lead stage not found.');
    }

    if (input.title !== undefined) stage.title = input.title.trim();
    if (input.dotColor !== undefined) stage.dotColor = input.dotColor.trim();
    if (input.order !== undefined) stage.order = input.order;

    await stage.save();
    return stage;
  }

  /**
   * Reorder lead stages by updating their `order` index.
   */
  async reorderStages(input: ReorderLeadStagesInput, actor: IUserDocument) {
    await this.getStages(); // Ensure stages exist
    const updates = input.stageKeys.map((key, index) =>
      LeadStageModel.updateOne({ key, isDeleted: false }, { $set: { order: index } })
    );
    await Promise.all(updates);

    await Activity.create({
      entityType: 'Lead',
      entityId: actor._id.toString(),
      type: 'LEAD_STAGES_REORDERED',
      actorId: actor._id,
      meta: { stageKeys: input.stageKeys },
      at: new Date(),
    });

    return LeadStageModel.find({ isDeleted: false }).sort({ order: 1 });
  }

  /**
   * Delete a lead stage (stages with active leads or the last remaining stage are protected).
   */
  async deleteStage(id: string, actor: IUserDocument) {
    const filter = Types.ObjectId.isValid(id) ? { _id: id, isDeleted: false } : { key: id, isDeleted: false };
    const stage = await LeadStageModel.findOne(filter);
    if (!stage) {
      throw new AppError(404, 'NOT_FOUND', 'Lead stage not found.');
    }

    const totalRemaining = await LeadStageModel.countDocuments({ isDeleted: false });
    if (totalRemaining <= 1) {
      throw new AppError(
        400,
        'INVALID_REQUEST',
        'Cannot delete the only remaining pipeline stage. At least one stage must exist.'
      );
    }

    const activeLeadCount = await Lead.countDocuments({ stage: stage.key, isDeleted: false });
    if (activeLeadCount > 0) {
      throw new AppError(
        409,
        'CONFLICT',
        `Cannot delete stage "${stage.title}" because it contains ${activeLeadCount} active lead(s). Please move the leads first.`
      );
    }

    stage.isDeleted = true;
    await stage.save();

    await Activity.create({
      entityType: 'Lead',
      entityId: stage._id.toString(),
      type: 'LEAD_STAGE_DELETED',
      actorId: actor._id,
      meta: { key: stage.key, title: stage.title },
      at: new Date(),
    });

    return { message: `Stage "${stage.title}" deleted successfully.` };
  }
  /**
   * Staff/Admin: List leads with search, filters, date range and pagination.
   */
  async getLeads(query: GetLeadsQuery) {
    const { stage, source, ownerId, q, from, to, page, limit } = query;
    const filter: Record<string, any> = { isDeleted: false };

    if (stage) {
      const stageList = await this.getStages();
      const valid = stageList.some((s) => s.key === stage) || LEAD_STAGES.includes(stage as any);
      if (!valid) {
        throw new AppError(400, 'VALIDATION_ERROR', `Invalid stage query filter: "${stage}".`);
      }
      filter.stage = stage;
    }
    if (source) filter.source = source;
    if (ownerId) filter.ownerId = new Types.ObjectId(ownerId);

    if (q) {
      const regex = new RegExp(q.trim(), 'i');
      filter.$or = [{ name: regex }, { phone: regex }, { email: regex }, { interest: regex }];
    }

    if (from || to) {
      filter.createdAt = {};
      if (from) filter.createdAt.$gte = new Date(from);
      if (to) filter.createdAt.$lte = new Date(to);
    }

    const skip = (page - 1) * limit;
    const [leads, total] = await Promise.all([
      Lead.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('ownerId', 'name email role')
        .populate('patientId', 'name patientCode'),
      Lead.countDocuments(filter),
    ]);

    return {
      leads,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  /**
   * Staff/Admin: Kanban board grouped by stage with count per stage and 20 newest cards.
   */
  async getLeadsBoard() {
    const stageList = await this.getStages();
    const board: Record<string, { total: number; count: number; leads: any[]; cards: any[] }> = {};

    for (const st of stageList) {
      const [leads, total] = await Promise.all([
        Lead.find({ stage: st.key, isDeleted: false })
          .sort({ createdAt: -1 })
          .limit(20)
          .populate('ownerId', 'name email')
          .populate('patientId', 'name patientCode'),
        Lead.countDocuments({ stage: st.key, isDeleted: false }),
      ]);
      board[st.key] = { total, count: total, leads, cards: leads };
    }

    return { board, stages: board, stageList };
  }

  /**
   * Staff/Admin: Create a new lead.
   */
  async createLead(input: CreateLeadInput, actor: IUserDocument) {
    const normalizedPhone = normalizePhone(input.phone);

    const firstStage = await LeadStageModel.findOne({ isDeleted: false }).sort({ order: 1 });
    const defaultStage = firstStage ? firstStage.key : 'new';

    const lead = await Lead.create({
      name: input.name,
      phone: normalizedPhone,
      email: input.email,
      interest: input.interest,
      source: input.source,
      stage: defaultStage,
      ownerId: input.ownerId ? new Types.ObjectId(input.ownerId) : undefined,
      isDeleted: false,
    });

    await Activity.create({
      entityType: 'Lead',
      entityId: lead._id.toString(),
      type: 'LEAD_CREATED',
      actorId: actor._id,
      meta: { source: input.source, name: input.name },
      at: new Date(),
    });

    return lead;
  }

  /**
   * Staff/Admin: Get lead by ID.
   */
  async getLeadById(id: string) {
    const lead = await Lead.findOne({ _id: id, isDeleted: false })
      .populate('ownerId', 'name email role')
      .populate('patientId', 'name patientCode phone email');

    if (!lead) {
      throw new AppError(404, 'NOT_FOUND', 'Lead not found.');
    }

    return lead;
  }

  /**
   * Staff/Admin: Update lead contact and interest details.
   */
  async updateLead(id: string, input: UpdateLeadInput, actor: IUserDocument) {
    const lead = await Lead.findOne({ _id: id, isDeleted: false });
    if (!lead) {
      throw new AppError(404, 'NOT_FOUND', 'Lead not found.');
    }

    const previousOwnerId = lead.ownerId ? lead.ownerId.toString() : undefined;
    if (input.name !== undefined) lead.name = input.name;
    if (input.phone !== undefined) lead.phone = normalizePhone(input.phone);
    if (input.email !== undefined) lead.email = input.email;
    if (input.interest !== undefined) lead.interest = input.interest;
    if (input.source !== undefined) lead.source = input.source;
    if (input.ownerId !== undefined) {
      lead.ownerId = input.ownerId ? (new Types.ObjectId(input.ownerId) as any) : undefined;
    }

    await lead.save();

    if (input.ownerId && input.ownerId !== previousOwnerId) {
      notify(
        input.ownerId,
        'lead_assigned',
        'Lead Assigned',
        `Lead "${lead.name}" has been assigned to you.`,
        `/staff/leads?leadId=${lead._id}`
      );
    }

    await Activity.create({
      entityType: 'Lead',
      entityId: lead._id.toString(),
      type: 'LEAD_UPDATED',
      actorId: actor._id,
      meta: { updatedFields: Object.keys(input) },
      at: new Date(),
    });

    return lead;
  }

  /**
   * Staff/Admin: Move lead between stages.
   * Moving to lost requires a non-empty lostReason.
   */
  async changeLeadStage(id: string, input: ChangeLeadStageInput, actor: IUserDocument) {
    const lead = await Lead.findOne({ _id: id, isDeleted: false });
    if (!lead) {
      throw new AppError(404, 'NOT_FOUND', 'Lead not found.');
    }

    const stageList = await this.getStages();
    const validStage = stageList.some((s) => s.key === input.stage) || LEAD_STAGES.includes(input.stage as any);
    if (!validStage) {
      throw new AppError(400, 'INVALID_REQUEST', `Stage "${input.stage}" does not exist in the pipeline.`);
    }

    const previousStage = lead.stage;
    lead.stage = input.stage;
    if (input.stage === 'lost') {
      lead.lostReason = input.lostReason;
    }

    await lead.save();

    await Activity.create({
      entityType: 'Lead',
      entityId: lead._id.toString(),
      type: 'LEAD_STAGE_CHANGED',
      actorId: actor._id,
      meta: {
        from: previousStage,
        to: input.stage,
        lostReason: input.lostReason,
      },
      at: new Date(),
    });

    return lead;
  }

  /**
   * Staff/Admin: Convert lead into an active patient.
   * Matches by phone or email if already registered; creates new patient otherwise.
   * Converting twice returns 409 CONFLICT.
   */
  async convertLead(id: string, actor: IUserDocument) {
    const lead = await Lead.findOne({ _id: id, isDeleted: false });
    if (!lead) {
      throw new AppError(404, 'NOT_FOUND', 'Lead not found.');
    }

    if (lead.patientId) {
      throw new AppError(409, 'CONFLICT', 'Lead has already been converted to a patient.');
    }

    const normalizedPhone = normalizePhone(lead.phone);

    // Look for matching existing patient
    const searchConditions: any[] = [{ phone: normalizedPhone }];
    if (lead.email) {
      searchConditions.push({ email: lead.email });
    }

    let patient = await Patient.findOne({
      isDeleted: false,
      $or: searchConditions,
    });

    let isNewPatient = false;
    if (!patient) {
      isNewPatient = true;
      const patientCode = await generatePatientCode();
      patient = await Patient.create({
        patientCode,
        name: lead.name,
        phone: normalizedPhone,
        email: lead.email,
        source: lead.source,
        status: 'active',
      });
    }

    // Link patient to lead and close the lead
    lead.patientId = patient._id;
    lead.stage = 'closed';
    await lead.save();

    // Activity on Lead
    await Activity.create({
      entityType: 'Lead',
      entityId: lead._id.toString(),
      type: 'LEAD_CONVERTED',
      actorId: actor._id,
      meta: {
        patientId: patient._id.toString(),
        patientCode: patient.patientCode,
        isNewPatient,
      },
      at: new Date(),
    });

    // Activity on Patient
    await Activity.create({
      entityType: 'Patient',
      entityId: patient._id.toString(),
      type: 'PATIENT_LINKED_LEAD',
      actorId: actor._id,
      meta: {
        leadId: lead._id.toString(),
      },
      at: new Date(),
    });

    return { patient };
  }

  /**
   * Admin: Soft delete lead.
   */
  async deleteLead(id: string, actor: IUserDocument, ip?: string) {
    const lead = await Lead.findOne({ _id: id, isDeleted: false });
    if (!lead) {
      throw new AppError(404, 'NOT_FOUND', 'Lead not found.');
    }

    lead.isDeleted = true;
    lead.deletedAt = new Date();
    await lead.save();

    await AuditLog.create({
      actorId: actor._id,
      role: actor.role,
      action: 'LEAD_DELETED',
      entityType: 'Lead',
      entityId: lead._id.toString(),
      ip,
      meta: { name: lead.name, phone: lead.phone },
      at: new Date(),
    });

    return { message: 'Lead soft deleted successfully.' };
  }

  /**
   * Public: Handle public website enquiries.
   * Includes honeypot bot trap (returns generic success without creating records if filled).
   * Appends activity to open lead if same phone exists; creates new lead otherwise.
   */
  async handlePublicEnquiry(input: PublicEnquiryInput, ip?: string) {
    const genericResponse = {
      message: 'Thank you for reaching out. Our team will contact you shortly.',
    };

    // Honeypot check: if filled, silently return success without persisting
    const trapTriggered =
      (input.honeypot && input.honeypot.trim().length > 0) ||
      (input.websiteUrl && input.websiteUrl.trim().length > 0);

    if (trapTriggered) {
      return genericResponse;
    }

    const normalizedPhone = normalizePhone(input.phone);

    // Check for open lead with same phone
    const existingOpenLead = await Lead.findOne({
      phone: normalizedPhone,
      stage: { $nin: ['closed', 'lost'] },
      isDeleted: false,
    });

    if (existingOpenLead) {
      // Append activity to existing open lead
      await Activity.create({
        entityType: 'Lead',
        entityId: existingOpenLead._id.toString(),
        type: 'ENQUIRY_RECEIVED',
        meta: {
          concern: input.concern,
          preferredSpecialty: input.preferredSpecialty,
          ip,
        },
        at: new Date(),
      });

      notifyStaffMembers(
        'new_enquiry',
        'Website Enquiry Received',
        `New inquiry from existing lead ${input.name} (${normalizedPhone}).`,
        `/staff/leads?leadId=${existingOpenLead._id}`
      );

      return genericResponse;
    }

    // Create new website lead
    const interest = input.preferredSpecialty
      ? `${input.preferredSpecialty}: ${input.concern}`
      : input.concern;

    const firstStage = await LeadStageModel.findOne({ isDeleted: false }).sort({ order: 1 });
    const defaultStage = firstStage ? firstStage.key : 'new';

    const lead = await Lead.create({
      name: input.name,
      phone: normalizedPhone,
      email: input.email,
      interest,
      source: 'website',
      stage: defaultStage,
      isDeleted: false,
    });

    await Activity.create({
      entityType: 'Lead',
      entityId: lead._id.toString(),
      type: 'LEAD_CREATED',
      meta: {
        source: 'website',
        concern: input.concern,
        preferredSpecialty: input.preferredSpecialty,
        ip,
      },
      at: new Date(),
    });

    notifyStaffMembers(
      'new_enquiry',
      'New Website Enquiry',
      `New enquiry from ${lead.name} (${lead.phone}).`,
      `/staff/leads?leadId=${lead._id}`
    );

    return genericResponse;
  }
}

export const leadService = new LeadService();
