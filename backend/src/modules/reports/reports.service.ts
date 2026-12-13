import { Types } from 'mongoose';
import { Lead } from '../lead/lead.model.js';
import { Appointment } from '../appointment/appointment.model.js';
import { Patient } from '../patient/patient.model.js';
import { Doctor } from '../doctor/doctor.model.js';
import { Task } from '../task/task.model.js';
import { UserModel, type IUserDocument } from '../user/user.model.js';
import { AuditLog } from '../auditLog/auditLog.model.js';
import { AppError } from '../../middleware/errorHandler.js';
import { LEAD_STAGES } from '../../types/index.js';

export function parseDateRange(fromStr?: string, toStr?: string) {
  const now = new Date();
  let to: Date;
  let from: Date;

  if (toStr) {
    to = new Date(toStr.includes('T') ? toStr : `${toStr}T23:59:59.999+05:30`);
  } else {
    to = now;
  }

  if (fromStr) {
    from = new Date(fromStr.includes('T') ? fromStr : `${fromStr}T00:00:00+05:30`);
  } else {
    // Default 30 days before `to`
    from = new Date(to.getTime() - 30 * 24 * 60 * 60 * 1000);
  }

  if (isNaN(from.getTime()) || isNaN(to.getTime())) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Invalid date format.');
  }

  if (from > to) {
    throw new AppError(400, 'VALIDATION_ERROR', '"from" date must be earlier than or equal to "to" date.');
  }

  const durationMs = to.getTime() - from.getTime();
  const maxMs = 366 * 24 * 60 * 60 * 1000;
  if (durationMs > maxMs) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Date range cannot exceed 366 days.');
  }

  return { from, to, durationMs };
}

export function escapeCsvCell(val: any): string {
  if (val === null || val === undefined) return '';
  let str = String(val).trim();
  // Neutralise CSV formula injection (cells starting with =, +, -, @, tab, CR)
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export class ReportsService {
  /**
   * Summary metrics for current and previous period of the same length.
   */
  async getSummary(fromStr?: string, toStr?: string) {
    const { from, to, durationMs } = parseDateRange(fromStr, toStr);
    const prevTo = new Date(from.getTime());
    const prevFrom = new Date(prevTo.getTime() - durationMs);

    const computePeriodMetrics = async (start: Date, end: Date) => {
      const [totalLeads, convertedLeads, totalAppointments, noShows] = await Promise.all([
        Lead.countDocuments({ createdAt: { $gte: start, $lte: end }, isDeleted: false }),
        Lead.countDocuments({
          createdAt: { $gte: start, $lte: end },
          $or: [{ stage: 'closed' }, { patientId: { $ne: null } }],
          isDeleted: false,
        }),
        Appointment.countDocuments({ start: { $gte: start, $lte: end }, isDeleted: false }),
        Appointment.countDocuments({ start: { $gte: start, $lte: end }, status: 'no_show', isDeleted: false }),
      ]);

      const conversionRate = totalLeads > 0 ? Number(((convertedLeads / totalLeads) * 100).toFixed(2)) : 0;
      const noShowRate = totalAppointments > 0 ? Number(((noShows / totalAppointments) * 100).toFixed(2)) : 0;

      return {
        totalLeads,
        convertedLeads,
        conversionRate,
        totalAppointments,
        noShows,
        noShowRate,
      };
    };

    const [current, previous] = await Promise.all([
      computePeriodMetrics(from, to),
      computePeriodMetrics(prevFrom, prevTo),
    ]);

    const change = {
      totalLeads: current.totalLeads - previous.totalLeads,
      convertedLeads: current.convertedLeads - previous.convertedLeads,
      conversionRate: Number((current.conversionRate - previous.conversionRate).toFixed(2)),
      totalAppointments: current.totalAppointments - previous.totalAppointments,
      noShowRate: Number((current.noShowRate - previous.noShowRate).toFixed(2)),
    };

    return {
      period: { from, to },
      previousPeriod: { from: prevFrom, to: prevTo },
      current,
      previous,
      change,
    };
  }

  /**
   * Group leads by source.
   */
  async getLeadsBySource(fromStr?: string, toStr?: string) {
    const { from, to } = parseDateRange(fromStr, toStr);

    const aggregation = await Lead.aggregate([
      { $match: { createdAt: { $gte: from, $lte: to }, isDeleted: false } },
      { $group: { _id: '$source', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]);

    const total = aggregation.reduce((sum, item) => sum + item.count, 0);

    const sources = aggregation.map((item) => ({
      source: item._id,
      count: item.count,
      percentage: total > 0 ? Number(((item.count / total) * 100).toFixed(2)) : 0,
    }));

    return { total, sources };
  }

  /**
   * Funnel stage counts for leads.
   */
  async getFunnel(fromStr?: string, toStr?: string) {
    const { from, to } = parseDateRange(fromStr, toStr);

    const aggregation = await Lead.aggregate([
      { $match: { createdAt: { $gte: from, $lte: to }, isDeleted: false } },
      { $group: { _id: '$stage', count: { $sum: 1 } } },
    ]);

    const countMap = new Map<string, number>();
    aggregation.forEach((item) => countMap.set(item._id, item.count));

    const stages = LEAD_STAGES.map((stage) => ({
      stage,
      count: countMap.get(stage) || 0,
    }));

    const total = stages.reduce((sum, s) => sum + s.count, 0);

    const stagesWithRate = stages.map((s) => ({
      ...s,
      conversionRate: total > 0 ? Number(((s.count / total) * 100).toFixed(2)) : 0,
    }));

    return { total, stages: stagesWithRate, funnel: stagesWithRate };
  }

  /**
   * Leads over time bucketed in Asia/Kolkata timezone.
   */
  async getLeadsOverTime(fromStr?: string, toStr?: string, granularity: 'day' | 'week' = 'day') {
    const { from, to } = parseDateRange(fromStr, toStr);

    const format = granularity === 'week' ? '%G-W%V' : '%Y-%m-%d';

    const aggregation = await Lead.aggregate([
      { $match: { createdAt: { $gte: from, $lte: to }, isDeleted: false } },
      {
        $group: {
          _id: {
            $dateToString: {
              date: '$createdAt',
              timezone: '+05:30',
              format,
            },
          },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    const data = aggregation.map((item) => ({
      date: item._id,
      count: item.count,
    }));

    return { granularity, data };
  }

  /**
   * Doctor workload aggregation (appointments, completions, cancellations, revenue).
   */
  async getDoctorWorkload(fromStr?: string, toStr?: string) {
    const { from, to } = parseDateRange(fromStr, toStr);

    const aggregation = await Appointment.aggregate([
      { $match: { start: { $gte: from, $lte: to }, isDeleted: false } },
      {
        $group: {
          _id: '$doctorId',
          total: { $sum: 1 },
          completed: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
          cancelled: { $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] } },
          noShow: { $sum: { $cond: [{ $eq: ['$status', 'no_show'] }, 1, 0] } },
          revenue: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, '$fee', 0] } },
        },
      },
      { $sort: { total: -1 } },
    ]);

    const doctorIds = aggregation.map((a) => a._id);
    const doctors = await Doctor.find({ _id: { $in: doctorIds } }).populate('userId', 'name email');
    const doctorMap = new Map<string, any>();
    doctors.forEach((d) => doctorMap.set(d._id.toString(), d));

    const workload = aggregation.map((item) => {
      const doc = doctorMap.get(item._id.toString());
      return {
        doctorId: item._id,
        doctorName: (doc?.userId as any)?.name || 'Unknown Doctor',
        specialty: doc?.specialty || '',
        totalAppointments: item.total,
        completed: item.completed,
        cancelled: item.cancelled,
        noShow: item.noShow,
        revenue: item.revenue,
      };
    });

    return { workload };
  }

  /**
   * No-show rates breakdown.
   */
  async getNoShows(fromStr?: string, toStr?: string) {
    const { from, to } = parseDateRange(fromStr, toStr);

    const [doctorStats, dayStats, totalApts, totalNoShows] = await Promise.all([
      Appointment.aggregate([
        { $match: { start: { $gte: from, $lte: to }, isDeleted: false } },
        {
          $group: {
            _id: '$doctorId',
            total: { $sum: 1 },
            noShows: { $sum: { $cond: [{ $eq: ['$status', 'no_show'] }, 1, 0] } },
          },
        },
      ]),
      Appointment.aggregate([
        { $match: { start: { $gte: from, $lte: to }, isDeleted: false } },
        {
          $group: {
            _id: { $dayOfWeek: { date: '$start', timezone: '+05:30' } },
            total: { $sum: 1 },
            noShows: { $sum: { $cond: [{ $eq: ['$status', 'no_show'] }, 1, 0] } },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Appointment.countDocuments({ start: { $gte: from, $lte: to }, isDeleted: false }),
      Appointment.countDocuments({ start: { $gte: from, $lte: to }, status: 'no_show', isDeleted: false }),
    ]);

    const doctorIds = doctorStats.map((d) => d._id);
    const doctors = await Doctor.find({ _id: { $in: doctorIds } }).populate('userId', 'name');
    const doctorMap = new Map<string, any>();
    doctors.forEach((d) => doctorMap.set(d._id.toString(), (d.userId as any)?.name));

    const byDoctor = doctorStats.map((d) => ({
      doctorId: d._id,
      doctorName: doctorMap.get(d._id.toString()) || 'Unknown Doctor',
      total: d.total,
      noShows: d.noShows,
      noShowRate: d.total > 0 ? Number(((d.noShows / d.total) * 100).toFixed(2)) : 0,
    }));

    const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const byDayOfWeek = dayStats.map((d) => ({
      dayOfWeek: DAY_NAMES[d._id - 1] || `Day ${d._id}`,
      total: d.total,
      noShows: d.noShows,
      noShowRate: d.total > 0 ? Number(((d.noShows / d.total) * 100).toFixed(2)) : 0,
    }));

    const overallNoShowRate = totalApts > 0 ? Number(((totalNoShows / totalApts) * 100).toFixed(2)) : 0;

    return {
      totalAppointments: totalApts,
      totalNoShows,
      overallNoShowRate,
      byDoctor,
      byDayOfWeek,
    };
  }

  /**
   * Top staff performance metrics (leads handled, leads converted, tasks completed).
   */
  async getTopStaff(fromStr?: string, toStr?: string) {
    const { from, to } = parseDateRange(fromStr, toStr);

    const [leadAgg, taskAgg, staffUsers] = await Promise.all([
      Lead.aggregate([
        { $match: { createdAt: { $gte: from, $lte: to }, isDeleted: false, ownerId: { $ne: null } } },
        {
          $group: {
            _id: '$ownerId',
            leadsHandled: { $sum: 1 },
            leadsConverted: {
              $sum: { $cond: [{ $or: [{ $eq: ['$stage', 'closed'] }, { $ne: ['$patientId', null] }] }, 1, 0] },
            },
          },
        },
      ]),
      Task.aggregate([
        { $match: { completedAt: { $gte: from, $lte: to }, isDeleted: false, status: 'completed' } },
        {
          $group: {
            _id: '$assignedTo',
            tasksCompleted: { $sum: 1 },
          },
        },
      ]),
      UserModel.find({ role: { $in: ['staff', 'admin'] }, isDeleted: false }).select('name email role'),
    ]);

    const leadMap = new Map<string, any>();
    leadAgg.forEach((l) => leadMap.set(l._id.toString(), l));

    const taskMap = new Map<string, any>();
    taskAgg.forEach((t) => taskMap.set(t._id.toString(), t));

    const staffList = staffUsers.map((u) => {
      const uid = u._id.toString();
      const l = leadMap.get(uid);
      const t = taskMap.get(uid);
      return {
        staffId: u._id,
        name: u.name,
        email: u.email,
        role: u.role,
        leadsHandled: l?.leadsHandled || 0,
        leadsConverted: l?.leadsConverted || 0,
        tasksCompleted: t?.tasksCompleted || 0,
      };
    });

    return { staff: staffList.sort((a, b) => b.leadsConverted + b.tasksCompleted - (a.leadsConverted + a.tasksCompleted)) };
  }

  /**
   * Doctor's personal summary metrics.
   */
  async getMySummary(doctorUser: IUserDocument, fromStr?: string, toStr?: string) {
    const { from, to } = parseDateRange(fromStr, toStr);

    const doctor = await Doctor.findOne({ userId: doctorUser._id, isDeleted: false });
    if (!doctor) {
      throw new AppError(404, 'NOT_FOUND', 'Doctor record not found.');
    }

    const [totalAppointments, completed, noShows, cancelled, consultationDurations] = await Promise.all([
      Appointment.countDocuments({ doctorId: doctor._id, start: { $gte: from, $lte: to }, isDeleted: false }),
      Appointment.countDocuments({ doctorId: doctor._id, start: { $gte: from, $lte: to }, status: 'completed', isDeleted: false }),
      Appointment.countDocuments({ doctorId: doctor._id, start: { $gte: from, $lte: to }, status: 'no_show', isDeleted: false }),
      Appointment.countDocuments({ doctorId: doctor._id, start: { $gte: from, $lte: to }, status: 'cancelled', isDeleted: false }),
      Appointment.aggregate([
        {
          $match: {
            doctorId: doctor._id,
            start: { $gte: from, $lte: to },
            status: 'completed',
            isDeleted: false,
          },
        },
        {
          $project: {
            durationMinutes: {
              $divide: [{ $subtract: ['$end', '$start'] }, 60000],
            },
          },
        },
        {
          $group: {
            _id: null,
            avgDuration: { $avg: '$durationMinutes' },
          },
        },
      ]),
    ]);

    const avgConsultationMinutes =
      consultationDurations.length > 0 && consultationDurations[0].avgDuration
        ? Number(consultationDurations[0].avgDuration.toFixed(1))
        : doctor.slotMinutes || 15;

    const noShowRate = totalAppointments > 0 ? Number(((noShows / totalAppointments) * 100).toFixed(2)) : 0;
    const cancellationRate = totalAppointments > 0 ? Number(((cancelled / totalAppointments) * 100).toFixed(2)) : 0;

    return {
      period: { from, to },
      totalAppointments,
      completed,
      noShows,
      cancelled,
      noShowRate,
      cancellationRate,
      avgConsultationMinutes,
    };
  }

  /**
   * Generates sanitized CSV string with formula injection protection and audit logging.
   */
  async exportCsv(type: 'leads' | 'appointments' | 'patients', fromStr?: string, toStr?: string, actor?: IUserDocument, ip?: string) {
    const { from, to } = parseDateRange(fromStr, toStr);

    let headers: string[] = [];
    let rows: string[][] = [];

    if (type === 'leads') {
      headers = ['ID', 'Name', 'Phone', 'Email', 'Source', 'Stage', 'Interest', 'Created At'];
      const leads = await Lead.find({ createdAt: { $gte: from, $lte: to }, isDeleted: false }).sort({ createdAt: -1 });
      rows = leads.map((l) => [
        l._id.toString(),
        l.name,
        l.phone,
        l.email || '',
        l.source,
        l.stage,
        l.interest || '',
        l.createdAt?.toISOString() || '',
      ]);
    } else if (type === 'appointments') {
      headers = [
        'ID',
        'Appointment Code',
        'Doctor ID',
        'Patient ID',
        'Start',
        'End',
        'Status',
        'Token',
        'Fee',
        'Payment Status',
      ];
      const appointments = await Appointment.find({ start: { $gte: from, $lte: to }, isDeleted: false }).sort({ start: 1 });
      rows = appointments.map((a) => [
        a._id.toString(),
        a.appointmentCode,
        a.doctorId.toString(),
        a.patientId.toString(),
        a.start.toISOString(),
        a.end.toISOString(),
        a.status,
        a.tokenNumber.toString(),
        a.fee.toString(),
        a.paymentStatus,
      ]);
    } else if (type === 'patients') {
      headers = ['ID', 'Patient Code', 'Name', 'Phone', 'Email', 'Gender', 'Status', 'Created At'];
      const patients = await Patient.find({ createdAt: { $gte: from, $lte: to }, isDeleted: false }).sort({ createdAt: -1 });
      rows = patients.map((p) => [
        p._id.toString(),
        p.patientCode,
        p.name,
        p.phone,
        p.email || '',
        p.gender || '',
        p.status,
        p.createdAt?.toISOString() || '',
      ]);
    }

    const csvLines = [
      headers.map(escapeCsvCell).join(','),
      ...rows.map((row) => row.map(escapeCsvCell).join(',')),
    ];

    if (actor) {
      await AuditLog.create({
        actorId: actor._id,
        role: actor.role,
        action: 'REPORT_EXPORTED',
        entityType: 'Report',
        ip,
        meta: { type, from: from.toISOString(), to: to.toISOString(), recordCount: rows.length },
        at: new Date(),
      });
    }

    return csvLines.join('\r\n');
  }
}

export const reportsService = new ReportsService();
