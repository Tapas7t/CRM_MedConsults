import { Request, Response } from 'express';
import { taskService } from './task.service.js';

export async function createTaskHandler(req: Request, res: Response) {
  const actor = req.user!;
  const task = await taskService.createTask(req.body, actor);
  res.status(201).json({ success: true, data: { task } });
}

export async function getTasksHandler(req: Request, res: Response) {
  const actor = req.user!;
  const data = await taskService.getTasks(req.query as any, actor);
  res.status(200).json({ success: true, data });
}

export async function getTaskByIdHandler(req: Request, res: Response) {
  const actor = req.user!;
  const task = await taskService.getTaskById(req.params.id as string, actor);
  res.status(200).json({ success: true, data: { task } });
}

export async function updateTaskHandler(req: Request, res: Response) {
  const actor = req.user!;
  const task = await taskService.updateTask(req.params.id as string, req.body, actor);
  res.status(200).json({ success: true, data: { task } });
}

export async function completeTaskHandler(req: Request, res: Response) {
  const actor = req.user!;
  const task = await taskService.completeTask(req.params.id as string, actor);
  res.status(200).json({ success: true, data: { task } });
}

export async function reopenTaskHandler(req: Request, res: Response) {
  const actor = req.user!;
  const task = await taskService.reopenTask(req.params.id as string, actor);
  res.status(200).json({ success: true, data: { task } });
}

export async function deleteTaskHandler(req: Request, res: Response) {
  const actor = req.user!;
  const data = await taskService.deleteTask(req.params.id as string, actor);
  res.status(200).json({ success: true, data });
}
