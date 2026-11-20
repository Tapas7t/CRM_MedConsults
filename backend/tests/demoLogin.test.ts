import dns from 'node:dns';

try {
  dns.setServers(['8.8.8.8', '8.8.4.4', '1.1.1.1']);
  if (dns.setDefaultResultOrder) {
    dns.setDefaultResultOrder('ipv4first');
  }
} catch {
  // Ignore
}

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { connectTestDB, disconnectTestDB, clearTestDB } from './testHelper.js';
import { UserModel } from '../src/modules/user/user.model.js';
import { Doctor } from '../src/modules/doctor/doctor.model.js';
import { AuditLog } from '../src/modules/auditLog/auditLog.model.js';
import { hashPassword } from '../src/utils/password.js';

describe('Demo Mode & Demo Login Integration Tests', () => {
  beforeAll(async () => {
    await connectTestDB();
  });

  afterAll(async () => {
    delete process.env.DEMO_MODE;
    delete process.env.RATE_LIMIT_MAX_DEMO;
    await disconnectTestDB();
  });

  beforeEach(async () => {
    await clearTestDB();
    delete process.env.DEMO_MODE;
    delete process.env.RATE_LIMIT_MAX_DEMO;
  });

  async function seedTestDemoAccounts() {
    const passwordHash = await hashPassword('DemoPassword123!');

    // Patient
    await UserModel.create({
      name: 'Aarav Sharma',
      email: 'patient@medconsults.example',
      phone: '+919820112233',
      passwordHash,
      role: 'patient',
      status: 'active',
      emailVerified: true,
      failedLogins: 0,
      refreshTokenHashes: [],
    });

    // Doctor
    const docUser = await UserModel.create({
      name: 'Dr. Rajesh Kulkarni',
      email: 'dr1@medconsults.example',
      phone: '+919820100001',
      passwordHash,
      role: 'doctor',
      status: 'active',
      emailVerified: true,
      failedLogins: 0,
      refreshTokenHashes: [],
    });

    await Doctor.create({
      userId: docUser._id,
      specialty: 'Cardiology',
      qualifications: ['MBBS', 'MD Cardiology'],
      registrationNo: 'MMC-DEMO-001',
      experienceYears: 15,
      languages: ['English', 'Hindi'],
      consultationFee: 1200,
      clinicRoom: 'Room 101',
      bio: 'Cardiologist',
      approvalStatus: 'approved',
      isOnline: true,
      slotMinutes: 15,
      weeklyAvailability: [],
      blockedDates: [],
    });

    // Staff
    await UserModel.create({
      name: 'Pooja Sawant',
      email: 'staff@medconsults.example',
      phone: '+919820011001',
      passwordHash,
      role: 'staff',
      status: 'active',
      emailVerified: true,
      failedLogins: 0,
      refreshTokenHashes: [],
    });

    // Admin
    await UserModel.create({
      name: 'Admin User',
      email: 'admin@medconsults.example',
      passwordHash,
      role: 'admin',
      status: 'active',
      emailVerified: true,
      failedLogins: 0,
      refreshTokenHashes: [],
    });
  }

  describe('GET /api/v1/settings/public', () => {
    it('returns demoEnabled: false when DEMO_MODE is not set or false', async () => {
      process.env.DEMO_MODE = 'false';
      const res = await request(app).get('/api/v1/settings/public');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.settings.demoEnabled).toBe(false);
    });

    it('returns demoEnabled: true when DEMO_MODE is enabled', async () => {
      process.env.DEMO_MODE = 'true';
      const res = await request(app).get('/api/v1/settings/public');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.settings.demoEnabled).toBe(true);
    });
  });

  describe('POST /api/v1/auth/demo-login', () => {
    it('returns 404 when DEMO_MODE is disabled by default', async () => {
      delete process.env.DEMO_MODE;
      const res = await request(app)
        .post('/api/v1/auth/demo-login')
        .send({ role: 'patient' });

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });

    it('returns 400 when role is invalid', async () => {
      process.env.DEMO_MODE = 'true';
      const res = await request(app)
        .post('/api/v1/auth/demo-login')
        .send({ role: 'superhero' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('returns 404 if seeded demo account does not exist', async () => {
      process.env.DEMO_MODE = 'true';
      const res = await request(app)
        .post('/api/v1/auth/demo-login')
        .send({ role: 'patient' });

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });

    it('returns 403 when seeded account is blocked', async () => {
      process.env.DEMO_MODE = 'true';
      await seedTestDemoAccounts();

      await UserModel.updateOne(
        { email: 'patient@medconsults.example' },
        { $set: { status: 'blocked' } }
      );

      const res = await request(app)
        .post('/api/v1/auth/demo-login')
        .send({ role: 'patient' });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('successfully signs in as patient, issues token and refresh cookie, and logs audit', async () => {
      process.env.DEMO_MODE = 'true';
      await seedTestDemoAccounts();

      const res = await request(app)
        .post('/api/v1/auth/demo-login')
        .send({ role: 'patient' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.accessToken).toBeDefined();
      expect(res.body.data.user.role).toBe('patient');
      expect(res.body.data.user.email).toBe('patient@medconsults.example');

      // Verify refresh cookie
      const cookies = res.headers['set-cookie'];
      expect(cookies).toBeDefined();
      const hasRefreshCookie = cookies.some((c: string) => c.includes('refreshToken='));
      expect(hasRefreshCookie).toBe(true);

      // Verify audit log
      const audit = await AuditLog.findOne({
        action: 'LOGIN_SUCCESS',
        'meta.mode': 'demo',
        'meta.demoRole': 'patient',
      });
      expect(audit).toBeDefined();
      expect(audit?.role).toBe('patient');
    });

    it('successfully signs in as doctor with approvalStatus', async () => {
      process.env.DEMO_MODE = 'true';
      await seedTestDemoAccounts();

      const res = await request(app)
        .post('/api/v1/auth/demo-login')
        .send({ role: 'doctor' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.accessToken).toBeDefined();
      expect(res.body.data.user.role).toBe('doctor');
      expect(res.body.data.user.approvalStatus).toBe('approved');
    });

    it('successfully signs in as reception staff', async () => {
      process.env.DEMO_MODE = 'true';
      await seedTestDemoAccounts();

      const res = await request(app)
        .post('/api/v1/auth/demo-login')
        .send({ role: 'staff' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.role).toBe('staff');
      expect(res.body.data.user.email).toBe('staff@medconsults.example');
    });

    it('successfully signs in as admin', async () => {
      process.env.DEMO_MODE = 'true';
      await seedTestDemoAccounts();

      const res = await request(app)
        .post('/api/v1/auth/demo-login')
        .send({ role: 'admin' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.role).toBe('admin');
      expect(res.body.data.user.email).toBe('admin@medconsults.example');
    });

    it('enforces rate limiting on /demo-login', async () => {
      process.env.DEMO_MODE = 'true';
      process.env.RATE_LIMIT_MAX_DEMO = '1';
      await seedTestDemoAccounts();

      // With threshold lowered to 1, subsequent request triggers 429
      const limitedRes = await request(app)
        .post('/api/v1/auth/demo-login')
        .send({ role: 'patient' });

      expect(limitedRes.status).toBe(429);
      expect(limitedRes.body.success).toBe(false);
      expect(limitedRes.body.error.code).toBe('RATE_LIMIT_EXCEEDED');
    });
  });
});
