import { Types } from 'mongoose';
import { Notification } from './notification.model.js';
import { AppError } from '../../middleware/errorHandler.js';
import type { GetNotificationsQuery } from './notification.schemas.js';

export class NotificationService {
  /**
   * Retrieves notifications for the authenticated user only.
   */
  async getNotifications(userId: Types.ObjectId, query: GetNotificationsQuery) {
    const filter: Record<string, any> = { userId };

    if (query.read !== undefined) {
      filter.read = query.read;
    }

    if (query.type) {
      filter.type = query.type;
    }

    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const [notifications, total, unreadCount] = await Promise.all([
      Notification.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Notification.countDocuments(filter),
      Notification.countDocuments({ userId, read: false }),
    ]);

    return {
      notifications,
      unreadCount,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  /**
   * Marks a single notification as read. Wrong owner returns 404.
   */
  async markAsRead(id: string, userId: Types.ObjectId) {
    const notification = await Notification.findOne({ _id: id, userId });
    if (!notification) {
      throw new AppError(404, 'NOT_FOUND', 'Notification not found.');
    }

    notification.read = true;
    await notification.save();
    return notification;
  }

  /**
   * Marks all notifications as read for the calling user.
   */
  async markAllAsRead(userId: Types.ObjectId) {
    const res = await Notification.updateMany({ userId, read: false }, { $set: { read: true } });
    return {
      message: 'All notifications marked as read.',
      updatedCount: res.modifiedCount,
    };
  }

  /**
   * Deletes a notification belonging to the caller. Wrong owner returns 404.
   */
  async deleteNotification(id: string, userId: Types.ObjectId) {
    const res = await Notification.deleteOne({ _id: id, userId });
    if (res.deletedCount === 0) {
      throw new AppError(404, 'NOT_FOUND', 'Notification not found.');
    }

    return { message: 'Notification deleted successfully.' };
  }
}

export const notificationService = new NotificationService();
