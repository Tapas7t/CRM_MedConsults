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
import { signAccess } from '../src/utils/jwt.js';
import { hashPassword } from '../src/utils/password.js';

describe('Staff Clinicians Directory Endpoint (GET /api/v1/doctors/directory)', () => {
  beforeAll(async () => {
    await connectTestDB();
  });

  afterAll(async () => {
    await disconnectTestDB();
  });

  beforeEach(async () => {
    await clearTestDB();
  });

  it('rejects unauthenticated requests with 401 Unauthorized', async () => {
    const res = await request(app).get('/api/v1/doctors/directory');
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('rejects patient role with 403 Forbidden', async () => {
    const patientUser = await UserModel.create({
      name: 'Test Patient',
      email: 'patient@example.com',
      passwordHash: await hashPassword('Password123!'),
      role: 'patient',
      status: 'active',
      emailVerified: true,
    });
    const patientToken = signAccess({
      userId: patientUser._id.toString(),
      role: 'patient',
    });

    const res = await request(app)
      .get('/api/v1/doctors/directory')
      .set('Authorization', `Bearer ${patientToken}`);

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
  });

  it('allows staff role and returns rich clinician details with phone, email, and live status', async () => {
    const staffUser = await UserModel.create({
      name: 'Reception Staff',
      email: 'staff@medconsults.example',
      passwordHash: await hashPassword('Password123!'),
      role: 'staff',
      status: 'active',
      emailVerified: true,
    });
    const staffToken = signAccess({
      userId: staffUser._id.toString(),
      role: 'staff',
    });

    // Create 2 doctors: Dr. Tapas (online) and Dr. Priya (offline)
    const docUser1 = await UserModel.create({
      name: 'Dr. Tapas',
      email: 'dr1@gmail.com',
      phone: '+919820100001',
      passwordHash: await hashPassword('Tapas@123'),
      role: 'doctor',
      status: 'active',
      emailVerified: true,
    });

    await Doctor.create({
      userId: docUser1._id,
      specialty: 'Cardiology',
      qualifications: ['MBBS', 'MD'],
      registrationNo: 'MMC-DEMO-2010-001',
      experienceYears: 15,
      languages: ['English', 'Hindi'],
      consultationFee: 1200,
      clinicRoom: 'Room 101',
      approvalStatus: 'approved',
      isOnline: true,
      lastSeenAt: new Date(),
      slotMinutes: 15,
      weeklyAvailability: [
        {
          dayOfWeek: new Date().getDay(),
          slots: [{ start: '09:00', end: '13:00' }],
        },
      ],
    });

    const docUser2 = await UserModel.create({
      name: 'Dr. Priya Nair',
      email: 'dr2@medconsults.example',
      phone: '+919820100002',
      passwordHash: await hashPassword('Password123!'),
      role: 'doctor',
      status: 'active',
      emailVerified: true,
    });

    await Doctor.create({
      userId: docUser2._id,
      specialty: 'Dermatology',
      qualifications: ['MBBS', 'MD (Dermatology)'],
      registrationNo: 'MMC-DEMO-2014-002',
      experienceYears: 10,
      languages: ['English'],
      consultationFee: 900,
      clinicRoom: 'Room 102',
      approvalStatus: 'approved',
      isOnline: false,
      slotMinutes: 20,
      weeklyAvailability: [],
    });

    const res = await request(app)
      .get('/api/v1/doctors/directory')
      .set('Authorization', `Bearer ${staffToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.doctors).toHaveLength(2);
    expect(res.body.data.stats.total).toBe(2);
    expect(res.body.data.stats.onlineCount).toBe(1);

    const drTapas = res.body.data.doctors.find((d: any) => d.name === 'Dr. Tapas');
    expect(drTapas).toBeDefined();
    expect(drTapas.email).toBe('dr1@gmail.com');
    expect(drTapas.phone).toBe('+919820100001');
    expect(drTapas.isOnline).toBe(true);
    expect(drTapas.clinicRoom).toBe('Room 101');
    expect(drTapas.consultationFee).toBe(1200);
    expect(drTapas.onDutyToday).toBe(true);

    const drPriya = res.body.data.doctors.find((d: any) => d.name === 'Dr. Priya Nair');
    expect(drPriya).toBeDefined();
    expect(drPriya.isOnline).toBe(false);
  });

  it('supports searching by doctor name and filtering by online status', async () => {
    const staffUser = await UserModel.create({
      name: 'Reception Staff',
      email: 'staff@medconsults.example',
      passwordHash: await hashPassword('Password123!'),
      role: 'staff',
      status: 'active',
      emailVerified: true,
    });
    const staffToken = signAccess({
      userId: staffUser._id.toString(),
      role: 'staff',
    });

    const docUser = await UserModel.create({
      name: 'Dr. Tapas',
      email: 'dr1@gmail.com',
      phone: '+919820100001',
      passwordHash: await hashPassword('Tapas@123'),
      role: 'doctor',
      status: 'active',
      emailVerified: true,
    });

    await Doctor.create({
      userId: docUser._id,
      specialty: 'Cardiology',
      qualifications: ['MBBS', 'MD'],
      registrationNo: 'MMC-DEMO-2010-001',
      experienceYears: 15,
      languages: ['English'],
      consultationFee: 1200,
      clinicRoom: 'Room 101',
      approvalStatus: 'approved',
      isOnline: true,
      lastSeenAt: new Date(),
      slotMinutes: 15,
      weeklyAvailability: [],
    });

    // Search for Tapas
    const searchRes = await request(app)
      .get('/api/v1/doctors/directory?q=Tapas')
      .set('Authorization', `Bearer ${staffToken}`);

    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data.doctors).toHaveLength(1);
    expect(searchRes.body.data.doctors[0].name).toBe('Dr. Tapas');

    // Filter by online
    const onlineRes = await request(app)
      .get('/api/v1/doctors/directory?status=online')
      .set('Authorization', `Bearer ${staffToken}`);

    expect(onlineRes.status).toBe(200);
    expect(onlineRes.body.data.doctors).toHaveLength(1);

    // Filter by offline (should return empty list)
    const offlineRes = await request(app)
      .get('/api/v1/doctors/directory?status=offline')
      .set('Authorization', `Bearer ${staffToken}`);

    expect(offlineRes.status).toBe(200);
    expect(offlineRes.body.data.doctors).toHaveLength(0);
  });
});
