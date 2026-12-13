import { Request, Response } from 'express';
import { reportsService } from './reports.service.js';

export async function getSummaryHandler(req: Request, res: Response) {
  const { from, to } = req.query as { from?: string; to?: string };
  const data = await reportsService.getSummary(from, to);
  res.status(200).json({ success: true, data });
}

export async function getLeadsBySourceHandler(req: Request, res: Response) {
  const { from, to } = req.query as { from?: string; to?: string };
  const data = await reportsService.getLeadsBySource(from, to);
  res.status(200).json({ success: true, data });
}

export async function getFunnelHandler(req: Request, res: Response) {
  const { from, to } = req.query as { from?: string; to?: string };
  const data = await reportsService.getFunnel(from, to);
  res.status(200).json({ success: true, data });
}

export async function getLeadsOverTimeHandler(req: Request, res: Response) {
  const { from, to, granularity } = req.query as { from?: string; to?: string; granularity?: 'day' | 'week' };
  const data = await reportsService.getLeadsOverTime(from, to, granularity);
  res.status(200).json({ success: true, data });
}

export async function getDoctorWorkloadHandler(req: Request, res: Response) {
  const { from, to } = req.query as { from?: string; to?: string };
  const data = await reportsService.getDoctorWorkload(from, to);
  res.status(200).json({ success: true, data });
}

export async function getNoShowsHandler(req: Request, res: Response) {
  const { from, to } = req.query as { from?: string; to?: string };
  const data = await reportsService.getNoShows(from, to);
  res.status(200).json({ success: true, data });
}

export async function getTopStaffHandler(req: Request, res: Response) {
  const { from, to } = req.query as { from?: string; to?: string };
  const data = await reportsService.getTopStaff(from, to);
  res.status(200).json({ success: true, data });
}

export async function getMySummaryHandler(req: Request, res: Response) {
  const actor = req.user!;
  const { from, to } = req.query as { from?: string; to?: string };
  const data = await reportsService.getMySummary(actor, from, to);
  res.status(200).json({ success: true, data });
}

export async function exportCsvHandler(req: Request, res: Response) {
  const actor = req.user!;
  if (actor.isDemo) {
    const { AppError } = await import('../../middleware/errorHandler.js');
    throw new AppError(403, 'FORBIDDEN', 'Demo accounts cannot export clinic data.');
  }
  const ip = req.ip || req.socket.remoteAddress;
  const { type, from, to } = req.query as { type: 'leads' | 'appointments' | 'patients'; from?: string; to?: string };

  const csvContent = await reportsService.exportCsv(type, from, to, actor, ip);

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="${type}_report.csv"`);
  res.status(200).send(csvContent);
}
