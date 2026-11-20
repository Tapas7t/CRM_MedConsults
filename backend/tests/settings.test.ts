import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { connectTestDB, disconnectTestDB, clearTestDB } from './testHelper.js';
import { UserModel } from '../src/modules/user/user.model.js';
import { Doctor } from '../src/modules/doctor/doctor.model.js';
import { Patient } from '../src/modules/patient/patient.model.js';
import { Appointment } from '../src/modules/appointment/appointment.model.js';
import { Settings } from '../src/modules/settings/settings.model.js';
import { AuditLog } from '../src/modules/auditLog/auditLog.model.js';
import { signAccess } from '../src/utils/jwt.js';
import { hashPassword } from '../src/utils/password.js';
import { settingsService } from '../src/modules/settings/settings.service.js';

describe('Settings Module Integration Tests', () => {
  beforeAll(async () => {
    await connectTestDB();
  });

  afterAll(async () => {
    await disconnectTestDB();
  });

  beforeEach(async () => {
    await clearTestDB();
    settingsService.clearCache();
  });

  async function createUser(role: 'admin' | 'staff' | 'patient' | 'doctor', email: string) {
    const passwordHash = await hashPassword('SecurePass123!');
    return UserModel.create({
      name: `User ${role}`,
      email,
      phone: '+919820011223',
      passwordHash,
      role,
      status: 'active',
      emailVerified: true,
      failedLogins: 0,
      refreshTokenHashes: [],
    });
  }

  describe('GET /api/v1/settings/public', () => {
    it('returns public clinic settings without authentication and without sensitive fields', async () => {
      await Settings.create({
        clinicName: 'MedConsults Clinic Bandra',
        address: 'Bandra West, Mumbai',
        phone: '+919820012345',
        email: 'info@medconsults.example',
        workingHours: 'Mon-Sat: 09:00 - 20:00',
        cancellationWindowHours: 2,
        maxBookingDaysAhead: 30,
      });

      const res = await request(app).get('/api/v1/settings/public');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.settings.clinicName).toBe('MedConsults Clinic Bandra');
      expect(res.body.data.settings.address).toBe('Bandra West, Mumbai');
      expect(res.body.data.settings.phone).toBe('+919820012345');
      expect(res.body.data.settings.workingHours).toBe('Mon-Sat: 09:00 - 20:00');
      // Must not expose internal scheduling configuration
      expect(res.body.data.settings.cancellationWindowHours).toBeUndefined();
      expect(res.body.data.settings.maxBookingDaysAhead).toBeUndefined();
    });

    it('returns default public settings if no settings document exists in database', async () => {
      const res = await request(app).get('/api/v1/settings/public');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.settings.clinicName).toBe('MedConsults Clinic');
    });
  });

  describe('GET /api/v1/settings', () => {
    it('returns full settings for admin, 401 unauthenticated, 403 for staff, doctor, patient', async () => {
      const admin = await createUser('admin', 'admin.settings@test.com');
      const staff = await createUser('staff', 'staff.settings@test.com');
      const doctor = await createUser('doctor', 'doctor.settings@test.com');
      const patient = await createUser('patient', 'patient.settings@test.com');

      const adminToken = signAccess({ userId: admin._id.toString(), role: 'admin' });
      const staffToken = signAccess({ userId: staff._id.toString(), role: 'staff' });
      const doctorToken = signAccess({ userId: doctor._id.toString(), role: 'doctor' });
      const patientToken = signAccess({ userId: patient._id.toString(), role: 'patient' });

      // Unauthenticated -> 401
      const res401 = await request(app).get('/api/v1/settings');
      expect(res401.status).toBe(401);

      // Staff, doctor, patient -> 403
      const resStaff = await request(app)
        .get('/api/v1/settings')
        .set('Authorization', `Bearer ${staffToken}`);
      expect(resStaff.status).toBe(403);

      const resDoc = await request(app)
        .get('/api/v1/settings')
        .set('Authorization', `Bearer ${doctorToken}`);
      expect(resDoc.status).toBe(403);

      const resPatient = await request(app)
        .get('/api/v1/settings')
        .set('Authorization', `Bearer ${patientToken}`);
      expect(resPatient.status).toBe(403);

      // Admin -> 200
      const resAdmin = await request(app)
        .get('/api/v1/settings')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(resAdmin.status).toBe(200);
      expect(resAdmin.body.success).toBe(true);
      expect(resAdmin.body.data.settings.cancellationWindowHours).toBe(2);
      expect(resAdmin.body.data.settings.maxBookingDaysAhead).toBe(30);
    });
  });

  describe('PUT /api/v1/settings', () => {
    it('allows admin to update settings, writes audit log, and rejects invalid bounds', async () => {
      const admin = await createUser('admin', 'admin.update@test.com');
      const adminToken = signAccess({ userId: admin._id.toString(), role: 'admin' });

      // Validation failure: cancellationWindowHours out of range (0-48)
      const resBadWindow = await request(app)
        .put('/api/v1/settings')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ cancellationWindowHours: 50 });
      expect(resBadWindow.status).toBe(400);

      // Validation failure: maxBookingDaysAhead out of range (1-90)
      const resBadAhead = await request(app)
        .put('/api/v1/settings')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ maxBookingDaysAhead: 100 });
      expect(resBadAhead.status).toBe(400);

      // Successful update
      const resOk = await request(app)
        .put('/api/v1/settings')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          clinicName: 'MedConsults Specialty Center',
          cancellationWindowHours: 4,
          maxBookingDaysAhead: 14,
        });

      expect(resOk.status).toBe(200);
      expect(resOk.body.success).toBe(true);
      expect(resOk.body.data.settings.clinicName).toBe('MedConsults Specialty Center');
      expect(resOk.body.data.settings.cancellationWindowHours).toBe(4);
      expect(resOk.body.data.settings.maxBookingDaysAhead).toBe(14);

      // Verify audit log
      const log = await AuditLog.findOne({ action: 'SETTINGS_UPDATED', actorId: admin._id });
      expect(log).toBeDefined();
      expect(log?.meta?.cancellationWindowHours).toBe(4);
      expect(log?.meta?.maxBookingDaysAhead).toBe(14);
    });

    it('settings changes dynamically affect cancellation window enforcement for patients', async () => {
      const admin = await createUser('admin', 'admin.sched@test.com');
      const adminToken = signAccess({ userId: admin._id.toString(), role: 'admin' });

      const patientUser = await createUser('patient', 'patient.cancel@test.com');
      const patientToken = signAccess({ userId: patientUser._id.toString(), role: 'patient' });

      const doctorUser = await createUser('doctor', 'doctor.cancel@test.com');
      const doctor = await Doctor.create({
        userId: doctorUser._id,
        specialty: 'General Medicine',
        qualifications: ['MBBS'],
        registrationNo: 'REG-SETTINGS-01',
        experienceYears: 5,
        languages: ['English'],
        consultationFee: 500,
        clinicRoom: 'Room 101',
        slotMinutes: 15,
        approvalStatus: 'approved',
        weeklyAvailability: [],
      });

      const patient = await Patient.create({
        userId: patientUser._id,
        name: 'Cancel Patient',
        phone: '+919820011224',
        patientCode: 'PAT-CANCEL-01',
      });

      // Appointment starts in 90 minutes (1.5 hours from now)
      const start = new Date(Date.now() + 90 * 60 * 1000);
      const end = new Date(start.getTime() + 15 * 60 * 1000);

      const apt = await Appointment.create({
        appointmentCode: 'APT-CANCEL-90M',
        patientId: patient._id,
        doctorId: doctor._id,
        start,
        end,
        status: 'booked',
        tokenNumber: 1,
        queueDate: '2026-11-20',
        fee: 500,
        paymentStatus: 'pay_at_clinic',
        source: 'website',
      });

      // Default cancellation window is 2 hours (120 mins). Trying to cancel at 90 mins -> 400
      const resBlocked = await request(app)
        .post(`/api/v1/appointments/${apt._id}/cancel`)
        .set('Authorization', `Bearer ${patientToken}`)
        .send({ reason: 'Cannot make it' });
      expect(resBlocked.status).toBe(400);

      // Now admin changes cancellation window to 1 hour (60 mins)
      const resPut = await request(app)
        .put('/api/v1/settings')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ cancellationWindowHours: 1 });
      expect(resPut.status).toBe(200);

      // Now patient cancels the same appointment (90 mins > 60 mins window) -> 200 SUCCESS
      const resAllowed = await request(app)
        .post(`/api/v1/appointments/${apt._id}/cancel`)
        .set('Authorization', `Bearer ${patientToken}`)
        .send({ reason: 'Plans changed' });
      expect(resAllowed.status).toBe(200);
      expect(resAllowed.body.data.appointment.status).toBe('cancelled');
    });
  });
});
