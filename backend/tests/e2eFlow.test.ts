import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach, vi } from 'vitest';
import http from 'node:http';
import mongoose from 'mongoose';
import request from 'supertest';
import { io as ioClient, type Socket as ClientSocket } from 'socket.io-client';
import { app } from '../src/app.js';
import { connectTestDB, clearTestDB, disconnectTestDB } from './testHelper.js';
import { UserModel } from '../src/modules/user/user.model.js';
import { Doctor } from '../src/modules/doctor/doctor.model.js';
import { Patient } from '../src/modules/patient/patient.model.js';
import { Appointment } from '../src/modules/appointment/appointment.model.js';
import { emailService } from '../src/services/email.service.js';
import { runReminderSweep } from '../src/services/reminder.service.js';
import { hashPassword } from '../src/utils/password.js';
import { getKolkataDateString } from '../src/utils/date.js';
import {
  initSocketServer,
  closeSocketServer,
  resetSocketRateLimitForTesting,
} from '../src/realtime/socket.js';

function connectClient(url: string, token: string): Promise<ClientSocket> {
  return new Promise((resolve, reject) => {
    const socket = ioClient(url, {
      auth: { token },
      transports: ['websocket'],
      reconnection: false,
    });
    const timer = setTimeout(() => {
      socket.disconnect();
      reject(new Error('Socket connect timeout'));
    }, 4000);
    socket.on('connect', () => {
      clearTimeout(timer);
      resolve(socket);
    });
    socket.on('connect_error', (err) => {
      clearTimeout(timer);
      socket.disconnect();
      reject(err);
    });
  });
}

describe('End-to-End Clinic Flow & Negative Security Cases', () => {
  let server: http.Server;
  let baseUrl: string;
  const openClients: ClientSocket[] = [];

  beforeAll(async () => {
    await connectTestDB();
  });

  afterAll(async () => {
    delete process.env.DEMO_MODE;
    await disconnectTestDB();
  });

  beforeEach(async () => {
    await clearTestDB();
    vi.restoreAllMocks();
    process.env.DEMO_MODE = 'false';
    resetSocketRateLimitForTesting();

    server = http.createServer(app);
    initSocketServer(server, { maxConnectionsPerIpPerMinute: 100 });
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address();
    if (!addr || typeof addr === 'string') throw new Error('Invalid address');
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterEach(async () => {
    while (openClients.length > 0) {
      openClients.pop()?.disconnect();
    }
    closeSocketServer();
    await new Promise<void>((resolve) => {
      server.close(() => resolve());
    });
  });

  it('walks the full clinic lifecycle end-to-end with email, sockets, reminders, and notes privacy', async () => {
    const sendMailSpy = vi.spyOn(emailService, 'sendMail');

    // Seed Admin and Staff
    const pwHash = await hashPassword('ClinicPass123!');
    await UserModel.create({
      name: 'Clinic Admin',
      email: 'admin.e2e@test.com',
      passwordHash: pwHash,
      role: 'admin',
      status: 'active',
      emailVerified: true,
    });
    await UserModel.create({
      name: 'Reception Staff',
      email: 'staff.e2e@test.com',
      passwordHash: pwHash,
      role: 'staff',
      status: 'active',
      emailVerified: true,
    });

    // 1. Patient registers -> verification email -> verifies email
    const regPatRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Rohan Kulkarni',
      email: 'rohan.e2e@test.com',
      phone: '+919820111222',
      password: 'PatientPass123!',
    });
    expect(regPatRes.status).toBe(201);
    expect(sendMailSpy).toHaveBeenCalledWith(
      expect.objectContaining({ template: 'verification', to: 'rohan.e2e@test.com' })
    );
    const verifyLink = emailService.lastMail?.link || '';
    const verifyToken = new URL(verifyLink).searchParams.get('token')!;
    const verifyRes = await request(app).post('/api/v1/auth/verify-email').send({ token: verifyToken });
    expect(verifyRes.status).toBe(200);

    // 2. Doctor registers -> Admin approves -> Doctor sets availability
    const regDocRes = await request(app).post('/api/v1/auth/register-doctor').send({
      name: 'Dr. Meera Joshi',
      email: 'dr.meera.e2e@test.com',
      phone: '+919820333444',
      password: 'DoctorPass123!',
      specialty: 'Cardiology',
      qualifications: ['MBBS', 'MD'],
      registrationNo: 'MMC-E2E-001',
      experienceYears: 10,
      languages: ['English', 'Hindi'],
      consultationFee: 900,
      clinicRoom: 'Room 101',
    });
    expect(regDocRes.status).toBe(201);

    const adminLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin.e2e@test.com', password: 'ClinicPass123!' });
    const adminToken = adminLogin.body.data.accessToken as string;

    const docRecord = await Doctor.findOne({ registrationNo: 'MMC-E2E-001' });
    const approveRes = await request(app)
      .post(`/api/v1/doctors/${docRecord!._id}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Credentials verified' });
    expect(approveRes.status).toBe(200);

    const docLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'dr.meera.e2e@test.com', password: 'DoctorPass123!' });
    const docToken = docLogin.body.data.accessToken as string;

    const availRes = await request(app)
      .put('/api/v1/doctors/me/availability')
      .set('Authorization', `Bearer ${docToken}`)
      .send({
        slotMinutes: 15,
        weeklyAvailability: [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
          dayOfWeek,
          slots: [{ start: '09:00', end: '17:00' }],
        })),
      });
    expect(availRes.status).toBe(200);

    // 3. Log in Patient 1, Staff, and an unrelated Patient 2 + attach sockets
    const patLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'rohan.e2e@test.com', password: 'PatientPass123!' });
    const patToken = patLogin.body.data.accessToken as string;

    const staffLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'staff.e2e@test.com', password: 'ClinicPass123!' });
    const staffToken = staffLogin.body.data.accessToken as string;

    const pat2User = await UserModel.create({
      name: 'Other Patient',
      email: 'other.e2e@test.com',
      passwordHash: pwHash,
      role: 'patient',
      status: 'active',
      emailVerified: true,
    });
    await Patient.create({
      userId: pat2User._id,
      name: 'Other Patient',
      email: 'other.e2e@test.com',
      phone: '+919820999888',
      patientCode: 'P-E2E-002',
    });
    const pat2Login = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'other.e2e@test.com', password: 'ClinicPass123!' });
    const pat2Token = pat2Login.body.data.accessToken as string;

    const patSocket = await connectClient(baseUrl, patToken);
    const pat2Socket = await connectClient(baseUrl, pat2Token);
    const docSocket = await connectClient(baseUrl, docToken);
    const staffSocket = await connectClient(baseUrl, staffToken);
    openClients.push(patSocket, pat2Socket, docSocket, staffSocket);
    await new Promise((r) => setTimeout(r, 80));

    const socketHits = { pat1: 0, pat2: 0, doc: 0, staff: 0 };
    patSocket.on('appointment.changed', () => socketHits.pat1++);
    pat2Socket.on('appointment.changed', () => socketHits.pat2++);
    docSocket.on('appointment.changed', () => socketHits.doc++);
    staffSocket.on('appointment.changed', () => socketHits.staff++);

    // 4. Patient books tomorrow's slot -> booking_confirmation email + room-isolated socket event
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const tomorrowStr = getKolkataDateString(tomorrow);
    const bookStart = `${tomorrowStr}T10:00:00+05:30`;

    sendMailSpy.mockClear();
    const bookRes = await request(app)
      .post('/api/v1/appointments')
      .set('Authorization', `Bearer ${patToken}`)
      .send({ doctorId: docRecord!._id.toString(), start: bookStart, reason: 'Annual check' });
    expect(bookRes.status).toBe(201);
    const futureAptId = bookRes.body.data.appointment._id as string;

    expect(sendMailSpy).toHaveBeenCalledWith(
      expect.objectContaining({ template: 'booking_confirmation', to: 'rohan.e2e@test.com' })
    );
    await new Promise((r) => setTimeout(r, 100));
    expect(socketHits.pat1).toBe(1);
    expect(socketHits.doc).toBe(1);
    expect(socketHits.staff).toBe(1);
    expect(socketHits.pat2).toBe(0);

    // 5. Reminder sweep sends once at 24h before start and never resends
    const futureApt = await Appointment.findById(futureAptId);
    await Appointment.collection.updateOne(
      { _id: futureApt!._id },
      { $set: { createdAt: new Date(futureApt!.start.getTime() - 48 * 60 * 60 * 1000) } }
    );
    sendMailSpy.mockClear();
    const sweep1 = await runReminderSweep(
      new Date(futureApt!.start.getTime() - 24 * 60 * 60 * 1000),
      { enabled: true }
    );
    expect(sweep1.processed24h).toBe(1);
    expect(sendMailSpy).toHaveBeenCalledWith(
      expect.objectContaining({ template: 'reminder_24h', to: 'rohan.e2e@test.com' })
    );
    const sweep2 = await runReminderSweep(
      new Date(futureApt!.start.getTime() - 24 * 60 * 60 * 1000),
      { enabled: true }
    );
    expect(sweep2.processed24h).toBe(0);

    // 6. Today's appointment: Staff checks in -> Doctor calls in -> Doctor completes
    const patRecord = await Patient.findOne({ email: 'rohan.e2e@test.com' });
    const todayStr = getKolkataDateString();
    const todayApt = await Appointment.create({
      patientId: patRecord!._id,
      doctorId: docRecord!._id,
      start: new Date(Date.now() + 30 * 60 * 1000),
      end: new Date(Date.now() + 45 * 60 * 1000),
      queueDate: todayStr,
      tokenNumber: 1,
      appointmentCode: 'APT-E2E01',
      status: 'booked',
      source: 'website',
      fee: 900,
    });

    const checkInRes = await request(app)
      .post(`/api/v1/appointments/${todayApt._id}/check-in`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send();
    expect(checkInRes.status).toBe(200);

    const startRes = await request(app)
      .post(`/api/v1/appointments/${todayApt._id}/start`)
      .set('Authorization', `Bearer ${docToken}`)
      .send();
    expect(startRes.status).toBe(200);

    const completeRes = await request(app)
      .post(`/api/v1/appointments/${todayApt._id}/complete`)
      .set('Authorization', `Bearer ${docToken}`)
      .send();
    expect(completeRes.status).toBe(200);
    expect(completeRes.body.data.appointment.status).toBe('completed');

    // 7. Notes privacy: Doctor writes clinical note + finalised shared note
    const clinRes = await request(app)
      .post('/api/v1/notes')
      .set('Authorization', `Bearer ${docToken}`)
      .send({
        patientId: patRecord!._id.toString(),
        appointmentId: todayApt._id.toString(),
        body: 'Private ECG observation',
        visibility: 'clinical',
        isDraft: false,
      });
    expect(clinRes.status).toBe(201);

    const sharedRes = await request(app)
      .post('/api/v1/notes')
      .set('Authorization', `Bearer ${docToken}`)
      .send({
        patientId: patRecord!._id.toString(),
        appointmentId: todayApt._id.toString(),
        body: 'Shared diet advice',
        visibility: 'shared',
        isDraft: true,
      });
    expect(sharedRes.status).toBe(201);
    const finRes = await request(app)
      .post(`/api/v1/notes/${sharedRes.body.data.note._id}/finalise`)
      .set('Authorization', `Bearer ${docToken}`)
      .send();
    expect(finRes.status).toBe(200);

    const staffNotes = await request(app)
      .get(`/api/v1/notes?patientId=${patRecord!._id}`)
      .set('Authorization', `Bearer ${staffToken}`);
    expect(staffNotes.status).toBe(200);
    expect(staffNotes.body.data.notes).toHaveLength(0);

    const adminNotes = await request(app)
      .get(`/api/v1/notes?patientId=${patRecord!._id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminNotes.status).toBe(200);
    expect(adminNotes.body.data.notes).toHaveLength(0);

    const patientNotes = await request(app)
      .get('/api/v1/notes/mine')
      .set('Authorization', `Bearer ${patToken}`);
    expect(patientNotes.status).toBe(200);
    expect(patientNotes.body.data.notes).toHaveLength(1);
    expect(patientNotes.body.data.notes[0].body).toBe('Shared diet advice');

    // 8. Negative cases
    // 8a. Concurrent double booking of same slot -> one 201, one 409
    const raceStart = `${tomorrowStr}T11:00:00+05:30`;
    const [race1, race2] = await Promise.all([
      request(app)
        .post('/api/v1/appointments')
        .set('Authorization', `Bearer ${pat2Token}`)
        .send({ doctorId: docRecord!._id.toString(), start: raceStart, reason: 'Dup 1' }),
      request(app)
        .post('/api/v1/appointments')
        .set('Authorization', `Bearer ${patToken}`)
        .send({ doctorId: docRecord!._id.toString(), start: raceStart, reason: 'Dup 2' }),
    ]);
    const statuses = [race1.status, race2.status].sort();
    expect(statuses[0]).toBe(201);
    expect([400, 409]).toContain(statuses[1]);

    // 8b. Wrong-role access -> 403
    const wrongRole = await request(app)
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${patToken}`);
    expect(wrongRole.status).toBe(403);

    // 8c. Ownership check returns 404
    const foreignApt = await request(app)
      .get(`/api/v1/appointments/${futureAptId}`)
      .set('Authorization', `Bearer ${pat2Token}`);
    expect(foreignApt.status).toBe(404);

    // 8d. Blocked user -> 403 immediately
    const blockRes = await request(app)
      .post(`/api/v1/users/${pat2User._id}/block`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send();
    expect(blockRes.status).toBe(200);
    const blockedMe = await request(app)
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${pat2Token}`);
    expect(blockedMe.status).toBe(403);

    // 8e. Demo account restrictions
    process.env.DEMO_MODE = 'true';
    await UserModel.create({
      name: 'Demo Admin',
      email: 'admin@medconsults.example',
      passwordHash: pwHash,
      role: 'admin',
      status: 'active',
      emailVerified: true,
      isDemo: true,
    });
    const demoRes = await request(app).post('/api/v1/auth/demo-login').send({ role: 'admin' });
    expect(demoRes.status).toBe(200);
    const demoAdminToken = demoRes.body.data.accessToken as string;
    const demoSettings = await request(app)
      .put('/api/v1/settings')
      .set('Authorization', `Bearer ${demoAdminToken}`)
      .send({ clinicName: 'Blocked' });
    expect(demoSettings.status).toBe(403);

    // 8f. Reused refresh token outside grace window -> 401 REFRESH_TOKEN_INVALID & revokes sessions
    const patCookies = patLogin.headers['set-cookie'];
    const r1 = await request(app).post('/api/v1/auth/refresh').set('Cookie', patCookies);
    expect(r1.status).toBe(200);
    await mongoose.connection.db!
      .collection('rotatedrefreshtokens')
      .updateMany({}, { $set: { createdAt: new Date(Date.now() - 60 * 1000) } });
    const reuseRes = await request(app).post('/api/v1/auth/refresh').set('Cookie', patCookies);
    expect(reuseRes.status).toBe(401);
    expect(reuseRes.body.error.code).toBe('REFRESH_TOKEN_INVALID');
  }, 60000);
});
