process.env.TEST_TARGET = 'atlas';

import dns from 'node:dns';

try {
  dns.setServers(['8.8.8.8', '8.8.4.4', '1.1.1.1']);
  if (dns.setDefaultResultOrder) {
    dns.setDefaultResultOrder('ipv4first');
  }
} catch {
  // Ignore
}

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { app } from '../src/app.js';
import { env } from '../src/config/env.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { UserModel } from '../src/modules/user/user.model.js';
import { Doctor } from '../src/modules/doctor/doctor.model.js';
import { Patient } from '../src/modules/patient/patient.model.js';
import { Appointment } from '../src/modules/appointment/appointment.model.js';
import { Counter } from '../src/modules/appointment/counter.model.js';
import { signAccess } from '../src/utils/jwt.js';
import { hashPassword } from '../src/utils/password.js';

describe('Atlas Remote Smoke Suite (Opt-In)', () => {
  const getDbName = (uri: string): string => {
    try {
      const parsed = new URL(uri.replace('mongodb+srv://', 'http://').replace('mongodb://', 'http://'));
      return parsed.pathname.replace(/^\//, '').split('?')[0];
    } catch {
      return '';
    }
  };

  const devDbName = getDbName(env.MONGODB_URI);
  const testDbName = getDbName(env.MONGODB_URI_TEST);

  beforeAll(async () => {
    // 1. Refusal check: refuse if test database matches development database
    if (env.MONGODB_URI_TEST === env.MONGODB_URI) {
      throw new Error(
        'Refusal check failed: MONGODB_URI_TEST is identical to development database MONGODB_URI! Refusing to run tests against development database.'
      );
    }

    if (devDbName && testDbName && devDbName === testDbName) {
      throw new Error(
        `Refusal check failed: Test database name "${testDbName}" matches development database name "${devDbName}". Refusing to run.`
      );
    }

    // Connect to Atlas test database
    await connectDB();

    const activeDbName = mongoose.connection.db?.databaseName;
    if (devDbName && activeDbName === devDbName) {
      throw new Error(
        `Active database "${activeDbName}" is the development database. Refusing to run test:atlas!`
      );
    }
  });

  afterAll(async () => {
    await disconnectDB();
  });

  it('verifies Atlas database isolation safety checks', () => {
    expect(env.NODE_ENV).toBe('test');
    expect(process.env.TEST_TARGET).toBe('atlas');
    expect(env.MONGODB_URI_TEST).toBeDefined();
    expect(env.MONGODB_URI).toBeDefined();
    expect(env.MONGODB_URI_TEST).not.toEqual(env.MONGODB_URI);

    const activeDbName = mongoose.connection.db?.databaseName;
    expect(activeDbName).toBe(testDbName);
    expect(activeDbName).not.toBe(devDbName);
  });

  it('proves /health endpoint functions correctly (liveness)', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('status', 'ok');
    expect(res.body).toHaveProperty('timestamp');
  });

  it('proves /ready endpoint succeeds against remote MongoDB Atlas test database', async () => {
    const res = await request(app).get('/ready');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      status: 'ready',
      database: 'connected',
    });
  });

  it('proves complete appointment booking flow on real MongoDB Atlas test cluster', async () => {
    const timestamp = Date.now();
    const docEmail = `smoke.doc.${timestamp}@medconsults.example`;
    const patEmail = `smoke.pat.${timestamp}@medconsults.example`;
    const phone = `+919820${Math.floor(100000 + Math.random() * 900000)}`;

    const passwordHash = await hashPassword('DoctorPass123!');

    // 1. Create Doctor fixture
    const docUser = await UserModel.create({
      name: 'Dr. Atlas Smoke',
      email: docEmail,
      phone: `+919821${Math.floor(100000 + Math.random() * 900000)}`,
      passwordHash,
      role: 'doctor',
      status: 'active',
      emailVerified: true,
      failedLogins: 0,
    });

    const weeklyAvailability = [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
      dayOfWeek,
      slots: [
        { start: '09:00', end: '13:00' },
        { start: '16:00', end: '20:00' },
      ],
    }));

    const doctor = await Doctor.create({
      userId: docUser._id,
      specialty: 'Cardiology',
      qualifications: ['MBBS', 'MD (Cardiology)'],
      registrationNo: `MMC-SMK-${timestamp.toString().slice(-6)}`,
      experienceYears: 10,
      languages: ['English', 'Hindi'],
      consultationFee: 800,
      clinicRoom: 'Room 101',
      approvalStatus: 'approved',
      isOnline: false,
      weeklyAvailability,
      blockedDates: [],
      slotMinutes: 15,
    });

    // 2. Create Patient fixture
    const patUser = await UserModel.create({
      name: 'Smoke Patient',
      email: patEmail,
      phone,
      passwordHash,
      role: 'patient',
      status: 'active',
      emailVerified: true,
      failedLogins: 0,
    });

    const patient = await Patient.create({
      userId: patUser._id,
      name: 'Smoke Patient',
      phone,
      patientCode: `MC-SMK-${Date.now().toString().slice(-4)}`,
      email: patEmail,
      dateOfBirth: new Date('1990-01-01'),
      gender: 'other',
      bloodGroup: 'B+',
      address: {
        city: 'Mumbai',
        state: 'Maharashtra',
        pincode: '400050',
      },
    });

    const patToken = signAccess({ userId: patUser._id.toString(), role: 'patient' });

    // 3. Book a valid future slot for tomorrow 10:00 AM IST
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const tomorrowStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(tomorrow);
    const slotStart = new Date(`${tomorrowStr}T10:00:00+05:30`);

    const bookRes = await request(app)
      .post('/api/v1/appointments')
      .set('Authorization', `Bearer ${patToken}`)
      .send({
        doctorId: doctor._id.toString(),
        start: slotStart.toISOString(),
        reason: 'Atlas Smoke Test Appointment',
      });

    expect(bookRes.status).toBe(201);
    expect(bookRes.body.success).toBe(true);
    expect(bookRes.body.data.appointmentCode).toMatch(/^APT-[A-Z0-9]{8}$/);
    expect(bookRes.body.data.tokenNumber).toBe(1);
    expect(bookRes.body.data.appointment.status).toBe('booked');
    expect(bookRes.body.data.appointment.doctorId).toBe(doctor._id.toString());
    expect(bookRes.body.data.appointment.patientId).toBe(patient._id.toString());

    // 4. Cleanup fixtures created on Atlas test DB
    const aptId = bookRes.body.data.appointment._id;
    await Appointment.deleteOne({ _id: aptId });
    await Counter.deleteMany({ key: new RegExp(doctor._id.toString()) });
    await Patient.deleteOne({ _id: patient._id });
    await Doctor.deleteOne({ _id: doctor._id });
    await UserModel.deleteMany({ _id: { $in: [docUser._id, patUser._id] } });
  });
});
