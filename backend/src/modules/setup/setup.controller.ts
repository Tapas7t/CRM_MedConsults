import type { Request, Response, NextFunction } from 'express';
import { setupService } from './setup.service.js';

export class SetupController {
  async getStatus(_req: Request, res: Response, next: NextFunction) {
    try {
      const data = await setupService.getStatus();
      res.status(200).json({
        success: true,
        data,
      });
    } catch (err) {
      next(err);
    }
  }

  async createAdmin(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await setupService.createFirstAdmin(req.body, req.ip);
      res.status(201).json({
        success: true,
        data,
      });
    } catch (err) {
      next(err);
    }
  }
}

export const setupController = new SetupController();
