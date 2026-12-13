import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach } from 'vitest';
import http from 'node:http';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { io as ioClient, type Socket as ClientSocket } from 'socket.io-client';
import { connectTestDB, clearTestDB, disconnectTestDB } from './testHelper.js';
import { app } from '../src/app.js';
import { env } from '../src/config/env.js';
import { signAccess } from '../src/utils/jwt.js';
import { UserModel } from '../src/modules/user/user.model.js';
import { Doctor } from '../src/modules/doctor/doctor.model.js';
import { Patient } from '../src/modules/patient/patient.model.js';
import { Appointment } from '../src/modules/appointment/appointment.model.js';
import {
  initSocketServer,
  closeSocketServer,
  resetSocketRateLimitForTesting,
  emitAppointmentChanged,
  emitQueueChanged,
  emitNotificationCreated,
  emitDoctorPresence,
} from '../src/realtime/socket.js';

function connectClient(url: string, token?: string): Promise<ClientSocket> {
  return new Promise((resolve, reject) => {
    const socket = ioClient(url, {
      auth: token ? { token } : undefined,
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

describe('Socket.io Live Queue & Room Isolation', () => {
  let server: http.Server;
  let baseUrl: string;
  const openClients: ClientSocket[] = [];

  beforeAll(async () => {
    await connectTestDB();
  });

  afterAll(async () => {
    await disconnectTestDB();
  });

  beforeEach(async () => {
    await clearTestDB();
    resetSocketRateLimitForTesting();
    server = http.createServer(app);
    initSocketServer(server, { maxConnectionsPerIpPerMinute: 100 });
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address();
    if (!addr || typeof addr === 'string') throw new Error('Invalid server address');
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

  it('rejects missing, invalid, expired, and blocked user tokens on handshake', async () => {
    await expect(connectClient(baseUrl)).rejects.toThrow('UNAUTHORIZED');
    await expect(connectClient(baseUrl, 'not-a-valid-jwt')).rejects.toThrow('TOKEN_INVALID');

    const blockedUser = await UserModel.create({
      name: 'Blocked User',
      email: 'blocked@test.com',
      passwordHash: 'hash',
      role: 'patient',
      status: 'blocked',
      emailVerified: true,
    });

    const expiredToken = jwt.sign(
      { userId: blockedUser._id.toString(), role: 'patient' },
      env.JWT_ACCESS_SECRET,
      { expiresIn: -10 }
    );
    await expect(connectClient(baseUrl, expiredToken)).rejects.toThrow('TOKEN_EXPIRED');

    const blockedToken = signAccess({
      userId: blockedUser._id.toString(),
      role: 'patient',
    });
    await expect(connectClient(baseUrl, blockedToken)).rejects.toThrow('FORBIDDEN');
  });

  it('enforces room isolation and exact non-PII payload keys', async () => {
    const [pat1User, pat2User, doc1User, staffUser] = await Promise.all([
      UserModel.create({
        name: 'Patient One',
        email: 'pat1@test.com',
        passwordHash: 'hash',
        role: 'patient',
        status: 'active',
        emailVerified: true,
      }),
      UserModel.create({
        name: 'Patient Two',
        email: 'pat2@test.com',
        passwordHash: 'hash',
        role: 'patient',
        status: 'active',
        emailVerified: true,
      }),
      UserModel.create({
        name: 'Dr. One',
        email: 'dr1.sock@test.com',
        passwordHash: 'hash',
        role: 'doctor',
        status: 'active',
        emailVerified: true,
      }),
      UserModel.create({
        name: 'Staff One',
        email: 'staff1.sock@test.com',
        passwordHash: 'hash',
        role: 'staff',
        status: 'active',
        emailVerified: true,
      }),
    ]);

    const doc1 = await Doctor.create({
      userId: doc1User._id,
      specialty: 'Cardiology',
      registrationNo: 'MMC-SOCK-001',
      experienceYears: 8,
      consultationFee: 800,
      clinicRoom: 'Room 101',
      approvalStatus: 'approved',
    });

    const pat1Socket = await connectClient(
      baseUrl,
      signAccess({ userId: pat1User._id.toString(), role: 'patient' })
    );
    const pat2Socket = await connectClient(
      baseUrl,
      signAccess({ userId: pat2User._id.toString(), role: 'patient' })
    );
    const doc1Socket = await connectClient(
      baseUrl,
      signAccess({ userId: doc1User._id.toString(), role: 'doctor' })
    );
    const staffSocket = await connectClient(
      baseUrl,
      signAccess({ userId: staffUser._id.toString(), role: 'staff' })
    );
    openClients.push(pat1Socket, pat2Socket, doc1Socket, staffSocket);

    // Allow async room joins to settle
    await new Promise((r) => setTimeout(r, 80));

    const received = {
      pat1Apt: [] as unknown[],
      pat2Apt: [] as unknown[],
      doc1Apt: [] as unknown[],
      staffApt: [] as unknown[],
      pat1Queue: [] as unknown[],
      doc1Queue: [] as unknown[],
      staffQueue: [] as unknown[],
      pat1Presence: [] as unknown[],
      staffPresence: [] as unknown[],
      pat1Notif: [] as unknown[],
      pat2Notif: [] as unknown[],
    };

    pat1Socket.on('appointment.changed', (p) => received.pat1Apt.push(p));
    pat2Socket.on('appointment.changed', (p) => received.pat2Apt.push(p));
    doc1Socket.on('appointment.changed', (p) => received.doc1Apt.push(p));
    staffSocket.on('appointment.changed', (p) => received.staffApt.push(p));

    pat1Socket.on('queue.changed', (p) => received.pat1Queue.push(p));
    doc1Socket.on('queue.changed', (p) => received.doc1Queue.push(p));
    staffSocket.on('queue.changed', (p) => received.staffQueue.push(p));

    pat1Socket.on('doctor.presence', (p) => received.pat1Presence.push(p));
    staffSocket.on('doctor.presence', (p) => received.staffPresence.push(p));

    pat1Socket.on('notification.created', (p) => received.pat1Notif.push(p));
    pat2Socket.on('notification.created', (p) => received.pat2Notif.push(p));

    emitAppointmentChanged(
      {
        appointmentId: 'apt-123',
        doctorId: doc1._id.toString(),
        status: 'checked_in',
        tokenNumber: 4,
        queueDate: '2026-12-25',
      },
      pat1User._id.toString()
    );
    emitQueueChanged({ doctorId: doc1._id.toString(), queueDate: '2026-12-25' });
    emitDoctorPresence({ doctorId: doc1._id.toString(), online: true });
    emitNotificationCreated(pat1User._id.toString(), 'notif-999');

    await new Promise((r) => setTimeout(r, 120));

    // Room isolation assertions
    expect(received.pat1Apt).toHaveLength(1);
    expect(received.pat2Apt).toHaveLength(0);
    expect(received.doc1Apt).toHaveLength(1);
    expect(received.staffApt).toHaveLength(1);

    expect(received.pat1Queue).toHaveLength(0);
    expect(received.doc1Queue).toHaveLength(1);
    expect(received.staffQueue).toHaveLength(1);

    expect(received.pat1Presence).toHaveLength(0);
    expect(received.staffPresence).toHaveLength(1);

    expect(received.pat1Notif).toHaveLength(1);
    expect(received.pat2Notif).toHaveLength(0);

    // Exact payload keys (no PII)
    expect(Object.keys(received.pat1Apt[0] as object).sort()).toEqual([
      'appointmentId',
      'doctorId',
      'queueDate',
      'status',
      'tokenNumber',
    ]);
    expect(Object.keys(received.doc1Queue[0] as object).sort()).toEqual([
      'doctorId',
      'queueDate',
    ]);
    expect(Object.keys(received.staffPresence[0] as object).sort()).toEqual([
      'doctorId',
      'online',
    ]);
    expect(Object.keys(received.pat1Notif[0] as object).sort()).toEqual(['id']);
  });

  it('emits appointment.changed only after the database write is committed', async () => {
    const docUser = await UserModel.create({
      name: 'Dr. Commit',
      email: 'dr.commit@test.com',
      passwordHash: 'hash',
      role: 'doctor',
      status: 'active',
      emailVerified: true,
    });
    const staffUser = await UserModel.create({
      name: 'Staff Commit',
      email: 'staff.commit@test.com',
      passwordHash: 'hash',
      role: 'staff',
      status: 'active',
      emailVerified: true,
    });
    const patUser = await UserModel.create({
      name: 'Patient Commit',
      email: 'pat.commit@test.com',
      passwordHash: 'hash',
      role: 'patient',
      status: 'active',
      emailVerified: true,
    });

    const doc = await Doctor.create({
      userId: docUser._id,
      specialty: 'Dermatology',
      registrationNo: 'MMC-COM-001',
      experienceYears: 6,
      consultationFee: 700,
      clinicRoom: 'Room 102',
      approvalStatus: 'approved',
    });
    const pat = await Patient.create({
      userId: patUser._id,
      name: 'Patient Commit',
      email: 'pat.commit@test.com',
      phone: '+919820100333',
      patientCode: 'P-COM-001',
    });

    const todayKolkata = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(
      new Date()
    );
    const start = new Date(Date.now() + 2 * 60 * 60 * 1000);
    const end = new Date(start.getTime() + 30 * 60 * 1000);
    const apt = await Appointment.create({
      patientId: pat._id,
      doctorId: doc._id,
      start,
      end,
      queueDate: todayKolkata,
      tokenNumber: 1,
      appointmentCode: 'APT-COMMIT1',
      status: 'booked',
      source: 'website',
      fee: 700,
    });

    const staffToken = signAccess({ userId: staffUser._id.toString(), role: 'staff' });
    const staffSocket = await connectClient(baseUrl, staffToken);
    openClients.push(staffSocket);
    await new Promise((r) => setTimeout(r, 80));

    let dbStatusAtEmitTime: string | undefined;
    const eventPromise = new Promise<void>((resolve) => {
      staffSocket.once('appointment.changed', async (payload: { appointmentId: string }) => {
        const fresh = await Appointment.findById(payload.appointmentId);
        dbStatusAtEmitTime = fresh?.status;
        resolve();
      });
    });

    const res = await request(app)
      .post(`/api/v1/appointments/${apt._id}/check-in`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send();

    expect(res.status).toBe(200);
    await eventPromise;
    expect(dbStatusAtEmitTime).toBe('checked_in');
  });
});
