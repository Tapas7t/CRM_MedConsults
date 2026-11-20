import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { connectTestDB, disconnectTestDB, clearTestDB } from './testHelper.js';
import { UserModel } from '../src/modules/user/user.model.js';
import { Doctor } from '../src/modules/doctor/doctor.model.js';
import { Patient } from '../src/modules/patient/patient.model.js';
import { Notification } from '../src/modules/notification/notification.model.js';
import { signAccess } from '../src/utils/jwt.js';
import { hashPassword } from '../src/utils/password.js';
import { notify } from '../src/services/notification.service.js';

describe('Notifications Module Integration Tests', () => {
  beforeAll(async () => {
    await connectTestDB();
  });

  afterAll(async () => {
    await disconnectTestDB();
  });

  beforeEach(async () => {
    await clearTestDB();
  });

  async function createUser(role: 'admin' | 'staff' | 'patient' | 'doctor', email: string) {
    const passwordHash = await hashPassword('SecurePass123!');
    return UserModel.create({
      name: `User ${role}`,
      email,
      phone: '+919820011236',
      passwordHash,
      role,
      status: 'active',
      emailVerified: true,
      failedLogins: 0,
      refreshTokenHashes: [],
    });
  }

  describe('GET /api/v1/notifications', () => {
    it('returns own notifications and accurate unreadCount, strictly isolated from other users', async () => {
      const userA = await createUser('doctor', 'user.a@test.com');
      const userB = await createUser('staff', 'user.b@test.com');

      // Create 2 unread and 1 read for user A
      await Notification.create({
        userId: userA._id,
        type: 'appointment_booked',
        title: 'Appt 1',
        message: 'Message 1',
        read: false,
      });

      await Notification.create({
        userId: userA._id,
        type: 'task_assigned',
        title: 'Task 1',
        message: 'Message 2',
        read: false,
      });

      await Notification.create({
        userId: userA._id,
        type: 'doctor_approved',
        title: 'Approved',
        message: 'Message 3',
        read: true,
      });

      // Create 1 unread for user B
      await Notification.create({
        userId: userB._id,
        type: 'public_enquiry',
        title: 'Enquiry',
        message: 'Message B',
        read: false,
      });

      const tokenA = signAccess({ userId: userA._id.toString(), role: 'doctor' });

      const res = await request(app)
        .get('/api/v1/notifications')
        .set('Authorization', `Bearer ${tokenA}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.notifications).toHaveLength(3);
      expect(res.body.data.unreadCount).toBe(2);

      // Verify no notifications belonging to user B are returned
      const bMatches = res.body.data.notifications.filter(
        (n: any) => n.userId === userB._id.toString() || n.title === 'Enquiry'
      );
      expect(bMatches).toHaveLength(0);
    });
  });

  describe('PATCH /:id/read, POST /read-all, DELETE /:id', () => {
    it('marks notification as read, bulk marks all, and deletes own; wrong owner gets 404', async () => {
      const userA = await createUser('patient', 'pat.notif@test.com');
      const userB = await createUser('doctor', 'doc.notif@test.com');

      const notifA = await Notification.create({
        userId: userA._id,
        type: 'appointment_booked',
        title: 'Confirmed',
        message: 'Confirmed with doctor',
        read: false,
      });

      const notifB = await Notification.create({
        userId: userB._id,
        type: 'appointment_cancelled',
        title: 'Cancelled',
        message: 'Patient cancelled',
        read: false,
      });

      const tokenA = signAccess({ userId: userA._id.toString(), role: 'patient' });

      // User A attempts to mark User B's notification -> 404
      const resWrong = await request(app)
        .patch(`/api/v1/notifications/${notifB._id}/read`)
        .set('Authorization', `Bearer ${tokenA}`);
      expect(resWrong.status).toBe(404);

      // User A marks own notification as read -> 200
      const resRead = await request(app)
        .patch(`/api/v1/notifications/${notifA._id}/read`)
        .set('Authorization', `Bearer ${tokenA}`);
      expect(resRead.status).toBe(200);
      expect(resRead.body.data.notification.read).toBe(true);

      // User A marks all as read
      const resAll = await request(app)
        .post('/api/v1/notifications/read-all')
        .set('Authorization', `Bearer ${tokenA}`);
      expect(resAll.status).toBe(200);

      // User A deletes own notification -> 200
      const resDel = await request(app)
        .delete(`/api/v1/notifications/${notifA._id}`)
        .set('Authorization', `Bearer ${tokenA}`);
      expect(resDel.status).toBe(200);

      const exists = await Notification.findById(notifA._id);
      expect(exists).toBeNull();
    });
  });

  describe('Notification Service Resilience (notify)', () => {
    it('notify helper gracefully silences errors and never throws or disrupts main caller', async () => {
      // Calling notify with non-existent or invalid user should not throw
      await expect(
        notify(
          'invalid-id-format' as any,
          'appointment_booked',
          'Test Title',
          'Test Message'
        )
      ).resolves.toBeUndefined();
    });
  });
});
