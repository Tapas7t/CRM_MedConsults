import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { connectTestDB, disconnectTestDB, clearTestDB } from './testHelper.js';
import { UserModel } from '../src/modules/user/user.model.js';
import { Doctor } from '../src/modules/doctor/doctor.model.js';
import { Patient } from '../src/modules/patient/patient.model.js';
import { Lead } from '../src/modules/lead/lead.model.js';
import { Appointment } from '../src/modules/appointment/appointment.model.js';
import { AuditLog } from '../src/modules/auditLog/auditLog.model.js';
import { signAccess } from '../src/utils/jwt.js';
import { hashPassword } from '../src/utils/password.js';

describe('Reports Module Integration Tests', () => {
  beforeAll(async () => {
    await connectTestDB();
  });

  afterAll(async () => {
    await disconnectTestDB();
  });

  beforeEach(async () => {
    await clearTestDB();
  });

  async function createUser(role: 'admin' | 'staff' | 'patient' | 'doctor', email: string, name = 'User') {
    const passwordHash = await hashPassword('SecurePass123!');
    return UserModel.create({
      name,
      email,
      phone: '+919820011237',
      passwordHash,
      role,
      status: 'active',
      emailVerified: true,
      failedLogins: 0,
      refreshTokenHashes: [],
    });
  }

  describe('Validation & Date Bounds (All Reports)', () => {
    it('rejects date range exceeding 366 days and inverted ranges (from > to) with 400', async () => {
      const admin = await createUser('admin', 'admin.rep@test.com');
      const adminToken = signAccess({ userId: admin._id.toString(), role: 'admin' });

      // Range > 366 days -> 400
      const resTooLong = await request(app)
        .get('/api/v1/reports/summary?from=2024-01-01&to=2025-02-15')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(resTooLong.status).toBe(400);

      // Inverted range -> 400
      const resInverted = await request(app)
        .get('/api/v1/reports/summary?from=2026-05-10&to=2026-05-01')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(resInverted.status).toBe(400);
    });
  });

  describe('Role Access Controls (Staff vs Admin vs Doctor)', () => {
    it('staff can access summary, leads-by-source, funnel, but gets 403 on admin-only reports', async () => {
      const staff = await createUser('staff', 'staff.rep@test.com');
      const staffToken = signAccess({ userId: staff._id.toString(), role: 'staff' });

      // Staff allowed: summary
      const resSummary = await request(app)
        .get('/api/v1/reports/summary?from=2026-11-01&to=2026-11-20')
        .set('Authorization', `Bearer ${staffToken}`);
      expect(resSummary.status).toBe(200);

      // Staff allowed: leads-by-source
      const resSource = await request(app)
        .get('/api/v1/reports/leads-by-source?from=2026-11-01&to=2026-11-20')
        .set('Authorization', `Bearer ${staffToken}`);
      expect(resSource.status).toBe(200);

      // Staff allowed: funnel
      const resFunnel = await request(app)
        .get('/api/v1/reports/funnel?from=2026-11-01&to=2026-11-20')
        .set('Authorization', `Bearer ${staffToken}`);
      expect(resFunnel.status).toBe(200);

      // Staff FORBIDDEN: leads-over-time -> 403
      const resOverTime = await request(app)
        .get('/api/v1/reports/leads-over-time?from=2026-11-01&to=2026-11-20')
        .set('Authorization', `Bearer ${staffToken}`);
      expect(resOverTime.status).toBe(403);

      // Staff FORBIDDEN: doctor-workload -> 403
      const resWorkload = await request(app)
        .get('/api/v1/reports/doctor-workload?from=2026-11-01&to=2026-11-20')
        .set('Authorization', `Bearer ${staffToken}`);
      expect(resWorkload.status).toBe(403);

      // Staff FORBIDDEN: no-shows -> 403
      const resNoShows = await request(app)
        .get('/api/v1/reports/no-shows?from=2026-11-01&to=2026-11-20')
        .set('Authorization', `Bearer ${staffToken}`);
      expect(resNoShows.status).toBe(403);

      // Staff FORBIDDEN: export.csv -> 403
      const resCsv = await request(app)
        .get('/api/v1/reports/export.csv?type=leads&from=2026-11-01&to=2026-11-20')
        .set('Authorization', `Bearer ${staffToken}`);
      expect(resCsv.status).toBe(403);
    });
  });

  describe('Summary Report & Period Comparison Calculation', () => {
    it('accurately computes summary numbers and previous period comparison against hand-built fixtures', async () => {
      const admin = await createUser('admin', 'admin.calc@test.com');
      const adminToken = signAccess({ userId: admin._id.toString(), role: 'admin' });

      const docUser = await createUser('doctor', 'dr.calc@test.com');
      const doctor = await Doctor.create({
        userId: docUser._id,
        specialty: 'Pediatrics',
        qualifications: ['MBBS'],
        registrationNo: 'REG-CALC-01',
        experienceYears: 7,
        languages: ['English'],
        consultationFee: 600,
        clinicRoom: 'Room 102',
        slotMinutes: 15,
        approvalStatus: 'approved',
        weeklyAvailability: [],
      });

      const pat = await Patient.create({
        name: 'Calc Patient',
        phone: '+919820011238',
        patientCode: 'PAT-CALC-01',
      });

      // Period 1 (Current): 2026-11-11 to 2026-11-20 (10 days)
      // Period 0 (Previous): 2026-11-01 to 2026-11-10 (10 days)

      // Previous period leads: 2 leads, 1 converted/closed (50% conversion)
      await Lead.create({ name: 'Prev Lead 1', phone: '+919820011001', stage: 'closed', createdAt: new Date('2026-11-05T10:00:00Z') });
      await Lead.create({ name: 'Prev Lead 2', phone: '+919820011002', stage: 'new', createdAt: new Date('2026-11-06T10:00:00Z') });

      // Current period leads: 4 leads, 3 converted/closed (75% conversion)
      await Lead.create({ name: 'Cur Lead 1', phone: '+919820011003', stage: 'closed', createdAt: new Date('2026-11-12T10:00:00Z') });
      await Lead.create({ name: 'Cur Lead 2', phone: '+919820011004', stage: 'closed', createdAt: new Date('2026-11-13T10:00:00Z') });
      await Lead.create({ name: 'Cur Lead 3', phone: '+919820011005', stage: 'closed', createdAt: new Date('2026-11-14T10:00:00Z') });
      await Lead.create({ name: 'Cur Lead 4', phone: '+919820011006', stage: 'contacted', createdAt: new Date('2026-11-15T10:00:00Z') });

      // Previous period appointments: 2 total, 1 no-show (50% no-show rate)
      await Appointment.create({
        appointmentCode: 'APT-PREV-01',
        patientId: pat._id,
        doctorId: doctor._id,
        start: new Date('2026-11-03T10:00:00Z'),
        end: new Date('2026-11-03T10:15:00Z'),
        status: 'completed',
        tokenNumber: 1,
        queueDate: '2026-11-03',
        fee: 600,
        paymentStatus: 'pay_at_clinic',
        source: 'website',
      });
      await Appointment.create({
        appointmentCode: 'APT-PREV-02',
        patientId: pat._id,
        doctorId: doctor._id,
        start: new Date('2026-11-04T10:00:00Z'),
        end: new Date('2026-11-04T10:15:00Z'),
        status: 'no_show',
        tokenNumber: 1,
        queueDate: '2026-11-04',
        fee: 600,
        paymentStatus: 'pay_at_clinic',
        source: 'website',
      });

      // Current period appointments: 4 total, 1 no-show (25% no-show rate)
      for (let i = 1; i <= 3; i++) {
        await Appointment.create({
          appointmentCode: `APT-CUR-0${i}`,
          patientId: pat._id,
          doctorId: doctor._id,
          start: new Date(`2026-11-1${i}T10:00:00Z`),
          end: new Date(`2026-11-1${i}T10:15:00Z`),
          status: 'completed',
          tokenNumber: 1,
          queueDate: `2026-11-1${i}`,
          fee: 600,
          paymentStatus: 'pay_at_clinic',
          source: 'website',
        });
      }
      await Appointment.create({
        appointmentCode: 'APT-CUR-04',
        patientId: pat._id,
        doctorId: doctor._id,
        start: new Date('2026-11-15T10:00:00Z'),
        end: new Date('2026-11-15T10:15:00Z'),
        status: 'no_show',
        tokenNumber: 2,
        queueDate: '2026-11-15',
        fee: 600,
        paymentStatus: 'pay_at_clinic',
        source: 'website',
      });

      const res = await request(app)
        .get('/api/v1/reports/summary?from=2026-11-11&to=2026-11-20')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      const { current, previous, change } = res.body.data;

      // Leads: current 4, previous 2 -> +2 change
      expect(current.totalLeads).toBe(4);
      expect(previous.totalLeads).toBe(2);
      expect(change.totalLeads).toBe(2);

      // Conversion rate: current 75%, previous 50% -> +25% change
      expect(current.conversionRate).toBe(75);
      expect(previous.conversionRate).toBe(50);
      expect(change.conversionRate).toBe(25);

      // Appointments: current 4, previous 2 -> +2 change
      expect(current.totalAppointments).toBe(4);
      expect(previous.totalAppointments).toBe(2);
      expect(change.totalAppointments).toBe(2);

      // No-show rate: current 25%, previous 50% -> -25% change
      expect(current.noShowRate).toBe(25);
      expect(previous.noShowRate).toBe(50);
      expect(change.noShowRate).toBe(-25);
    });
  });

  describe('Doctor My Summary (GET /reports/my-summary)', () => {
    it('returns doctor own appointment totals, completed, no-shows, and average consultation time', async () => {
      const docUser = await createUser('doctor', 'dr.summary@test.com');
      const doctor = await Doctor.create({
        userId: docUser._id,
        specialty: 'Dermatology',
        qualifications: ['MBBS', 'DVD'],
        registrationNo: 'REG-MY-SUM-01',
        experienceYears: 6,
        languages: ['English'],
        consultationFee: 700,
        clinicRoom: 'Room 103',
        slotMinutes: 20,
        approvalStatus: 'approved',
        weeklyAvailability: [],
      });

      const pat = await Patient.create({
        name: 'My Summary Patient',
        phone: '+919820011239',
        patientCode: 'PAT-MY-01',
      });

      // 1 Completed (20 mins duration)
      await Appointment.create({
        appointmentCode: 'APT-MY-01',
        patientId: pat._id,
        doctorId: doctor._id,
        start: new Date('2026-11-15T09:00:00Z'),
        end: new Date('2026-11-15T09:20:00Z'),
        status: 'completed',
        tokenNumber: 1,
        queueDate: '2026-11-15',
        fee: 700,
        paymentStatus: 'pay_at_clinic',
        source: 'website',
      });

      // 1 Completed (40 mins duration)
      await Appointment.create({
        appointmentCode: 'APT-MY-02',
        patientId: pat._id,
        doctorId: doctor._id,
        start: new Date('2026-11-15T10:00:00Z'),
        end: new Date('2026-11-15T10:40:00Z'),
        status: 'completed',
        tokenNumber: 2,
        queueDate: '2026-11-15',
        fee: 700,
        paymentStatus: 'pay_at_clinic',
        source: 'website',
      });

      // 1 No-show
      await Appointment.create({
        appointmentCode: 'APT-MY-03',
        patientId: pat._id,
        doctorId: doctor._id,
        start: new Date('2026-11-15T11:00:00Z'),
        end: new Date('2026-11-15T11:20:00Z'),
        status: 'no_show',
        tokenNumber: 3,
        queueDate: '2026-11-15',
        fee: 700,
        paymentStatus: 'pay_at_clinic',
        source: 'website',
      });

      const doctorToken = signAccess({ userId: docUser._id.toString(), role: 'doctor' });

      const res = await request(app)
        .get('/api/v1/reports/my-summary?from=2026-11-01&to=2026-11-20')
        .set('Authorization', `Bearer ${doctorToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.totalAppointments).toBe(3);
      expect(res.body.data.completed).toBe(2);
      expect(res.body.data.noShows).toBe(1);
      // Average of 20 and 40 is 30 minutes
      expect(res.body.data.avgConsultationMinutes).toBe(30);
    });
  });

  describe('CSV Export & Formula Injection Protection', () => {
    it('streams CSV, neutralises formula injection (=, +, -, @), and writes audit log', async () => {
      const admin = await createUser('admin', 'admin.csv@test.com');
      const adminToken = signAccess({ userId: admin._id.toString(), role: 'admin' });

      // Create leads with malicious formula injection prefixes
      await Lead.create({
        name: '=cmd|/c calc!A0',
        phone: '+919820011240',
        stage: 'new',
        createdAt: new Date('2026-11-15T10:00:00Z'),
      });

      await Lead.create({
        name: '+SUM(1+1)',
        phone: '+919820011241',
        stage: 'new',
        createdAt: new Date('2026-11-15T10:00:00Z'),
      });

      await Lead.create({
        name: '@attacker.com',
        phone: '+919820011242',
        stage: 'new',
        createdAt: new Date('2026-11-15T10:00:00Z'),
      });

      await Lead.create({
        name: '-500',
        phone: '+919820011243',
        stage: 'new',
        createdAt: new Date('2026-11-15T10:00:00Z'),
      });

      const res = await request(app)
        .get('/api/v1/reports/export.csv?type=leads&from=2026-11-01&to=2026-11-20')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.header['content-type']).toContain('text/csv');

      const csvText = res.text;

      // Verify that every formula indicator is prefixed with a single quote (')
      expect(csvText).toContain("'-500");
      expect(csvText).toContain("'+SUM(1+1)");
      expect(csvText).toContain("'@attacker.com");
      expect(csvText).toContain("'=cmd|/c calc!A0");

      // Verify audit log entry
      const log = await AuditLog.findOne({ action: 'REPORT_EXPORTED', actorId: admin._id });
      expect(log).toBeDefined();
      expect(log?.meta?.type).toBe('leads');
    });
  });
});
