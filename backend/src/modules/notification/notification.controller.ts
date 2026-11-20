import { Request, Response } from 'express';
import { notificationService } from './notification.service.js';

export async function getNotificationsHandler(req: Request, res: Response) {
  const actor = req.user!;
  const data = await notificationService.getNotifications(actor._id, req.query as any);
  res.status(200).json({ success: true, data });
}

export async function markAsReadHandler(req: Request, res: Response) {
  const actor = req.user!;
  const notification = await notificationService.markAsRead(req.params.id as string, actor._id);
  res.status(200).json({ success: true, data: { notification } });
}

export async function markAllAsReadHandler(req: Request, res: Response) {
  const actor = req.user!;
  const data = await notificationService.markAllAsRead(actor._id);
  res.status(200).json({ success: true, data });
}

export async function deleteNotificationHandler(req: Request, res: Response) {
  const actor = req.user!;
  const data = await notificationService.deleteNotification(req.params.id as string, actor._id);
  res.status(200).json({ success: true, data });
}
