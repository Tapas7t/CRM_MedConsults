import { Types } from 'mongoose';
import { Notification } from '../modules/notification/notification.model.js';
import { UserModel } from '../modules/user/user.model.js';
import { emitNotificationCreated } from '../realtime/socket.js';

export async function notify(
  userId: Types.ObjectId | string,
  type: string,
  title: string,
  message: string,
  link?: string
): Promise<void> {
  try {
    const resolvedUserId = typeof userId === 'string' ? new Types.ObjectId(userId) : userId;
    const created = await Notification.create({
      userId: resolvedUserId,
      type,
      title,
      message,
      link,
      read: false,
    });
    emitNotificationCreated(resolvedUserId.toString(), created._id.toString());
  } catch (error) {
    // Failures in notify must never break the main action
    console.error('Notification dispatch failed (silenced):', error);
  }
}

export async function notifyStaffMembers(
  type: string,
  title: string,
  message: string,
  link?: string
): Promise<void> {
  try {
    const staffMembers = await UserModel.find({
      role: 'staff',
      status: 'active',
      isDeleted: false,
    }).select('_id');

    await Promise.all(
      staffMembers.map((staff) => notify(staff._id, type, title, message, link))
    );
  } catch (error) {
    console.error('Staff broadcast notification failed (silenced):', error);
  }
}
