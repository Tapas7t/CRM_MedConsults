import { Request, Response } from 'express';
import { AppError } from '../../middleware/errorHandler.js';
import { settingsService } from './settings.service.js';

export async function getPublicSettingsHandler(req: Request, res: Response) {
  const settings = await settingsService.getPublicSettings();
  res.status(200).json({ success: true, data: { settings } });
}

export async function getSettingsHandler(req: Request, res: Response) {
  const settings = await settingsService.getSettings();
  res.status(200).json({ success: true, data: { settings } });
}

export async function updateSettingsHandler(req: Request, res: Response) {
  const actor = req.user!;
  if (actor.isDemo) {
    throw new AppError(403, 'FORBIDDEN', 'Demo accounts cannot modify clinic settings.');
  }
  const ip = req.ip || req.socket.remoteAddress;
  const settings = await settingsService.updateSettings(req.body, actor, ip);
  res.status(200).json({ success: true, data: { settings } });
}
