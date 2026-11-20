import dns from 'node:dns';

try {
  dns.setServers(['8.8.8.8', '8.8.4.4', '1.1.1.1']);
  if (dns.setDefaultResultOrder) {
    dns.setDefaultResultOrder('ipv4first');
  }
} catch {
  // Ignore
}

import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import request from 'supertest';
import { Types } from 'mongoose';
import { app } from '../src/app.js';
import { connectTestDB, disconnectTestDB, clearTestDB } from './testHelper.js';
import { UserModel } from '../src/modules/user/user.model.js';
import { Doctor } from '../src/modules/doctor/doctor.model.js';
import { Patient } from '../src/modules/patient/patient.model.js';
import { Appointment } from '../src/modules/appointment/appointment.model.js';
import { Note } from '../src/modules/note/note.model.js';
import { Task } from '../src/modules/task/task.model.js';
import { Notification } from '../src/modules/notification/notification.model.js';
import { AuditLog } from '../src/modules/auditLog/auditLog.model.js';
import { Settings } from '../src/modules/settings/settings.model.js';
import { Lead } from '../src/modules/lead/lead.model.js';
import { signAccess } from '../src/utils/jwt.js';
import { hashPassword } from '../src/utils/password.js';

describe('Phase 5 Coverage Gaps & Edge Cases Suite', () => {
  let adminId: string;
  let staffId: string;
  let doctor1UserId: string;
  let doctor1DocId: string;
  let doctor2UserId: string;
  let doctor2DocId: string;
  let patient1UserId: string;
  let patient1Id: string;
  let patient2UserId: string;
  let patient2Id: string;

  let adminToken: string;
  let staffToken: string;
  let doctor1Token: string;
  let doctor2Token: string;
  let patient1Token: string;
  let patient2Token: string;

  beforeAll(async () => {
    await connectTestDB();
  });

  afterAll(async () => {
    await disconnectTestDB();
  });

  beforeEach(async () => {
    await clearTestDB();

    const pwdHash = await hashPassword('SecurePass123!');

    // Admin
    const adminUser = await UserModel.create({
      name: 'Admin Coverage',
      email: 'admin.cov@example.com',
      passwordHash: pwdHash,
      role: 'admin',
      status: 'active',
      emailVerified: true,
    });
    adminId = adminUser._id.toString();
    adminToken = signAccess({ userId: adminId, role: 'admin' });

    // Staff
    const staffUser = await UserModel.create({
      name: 'Staff Coverage',
      email: 'staff.cov@example.com',
      passwordHash: pwdHash,
      role: 'staff',
      status: 'active',
      emailVerified: true,
    });
    staffId = staffUser._id.toString();
    staffToken = signAccess({ userId: staffId, role: 'staff' });

    // Doctor 1
    const doc1User = await UserModel.create({
      name: 'Dr. Doctor One',
      email: 'doc1.cov@example.com',
      passwordHash: pwdHash,
      role: 'doctor',
      status: 'active',
      emailVerified: true,
    });
    doctor1UserId = doc1User._id.toString();
    doctor1Token = signAccess({ userId: doctor1UserId, role: 'doctor' });

    const doc1 = await Doctor.create({
      userId: doc1User._id,
      specialty: 'Cardiology',
      qualifications: ['MBBS', 'MD'],
      registrationNo: 'MMC-COV-001',
      experienceYears: 10,
      consultationFee: 1000,
      clinicRoom: 'Room 101',
      approvalStatus: 'approved',
      slotMinutes: 15,
      weeklyAvailability: [
        { dayOfWeek: 1, slots: [{ start: '09:00', end: '17:00' }] },
        { dayOfWeek: 2, slots: [{ start: '09:00', end: '17:00' }] },
        { dayOfWeek: 3, slots: [{ start: '09:00', end: '17:00' }] },
        { dayOfWeek: 4, slots: [{ start: '09:00', end: '17:00' }] },
        { dayOfWeek: 5, slots: [{ start: '09:00', end: '17:00' }] },
      ],
    });
    doctor1DocId = doc1._id.toString();

    // Doctor 2
    const doc2User = await UserModel.create({
      name: 'Dr. Doctor Two',
      email: 'doc2.cov@example.com',
      passwordHash: pwdHash,
      role: 'doctor',
      status: 'active',
      emailVerified: true,
    });
    doctor2UserId = doc2User._id.toString();
    doctor2Token = signAccess({ userId: doctor2UserId, role: 'doctor' });

    const doc2 = await Doctor.create({
      userId: doc2User._id,
      specialty: 'Dermatology',
      qualifications: ['MBBS', 'MD'],
      registrationNo: 'MMC-COV-002',
      experienceYears: 8,
      consultationFee: 800,
      clinicRoom: 'Room 102',
      approvalStatus: 'approved',
      slotMinutes: 15,
      weeklyAvailability: [
        { dayOfWeek: 1, slots: [{ start: '09:00', end: '17:00' }] },
      ],
    });
    doctor2DocId = doc2._id.toString();

    // Patient 1
    const pat1User = await UserModel.create({
      name: 'Patient One',
      email: 'pat1.cov@example.com',
      passwordHash: pwdHash,
      role: 'patient',
      status: 'active',
      emailVerified: true,
    });
    patient1UserId = pat1User._id.toString();
    patient1Token = signAccess({ userId: patient1UserId, role: 'patient' });

    const pat1 = await Patient.create({
      userId: pat1User._id,
      name: 'Patient One',
      phone: '+919820011001',
      email: 'pat1.cov@example.com',
      gender: 'male',
      source: 'website',
      patientCode: 'PAT-COV-01',
    });
    patient1Id = pat1._id.toString();

    // Patient 2
    const pat2User = await UserModel.create({
      name: 'Patient Two',
      email: 'pat2.cov@example.com',
      passwordHash: pwdHash,
      role: 'patient',
      status: 'active',
      emailVerified: true,
    });
    patient2UserId = pat2User._id.toString();
    patient2Token = signAccess({ userId: patient2UserId, role: 'patient' });

    const pat2 = await Patient.create({
      userId: pat2User._id,
      name: 'Patient Two',
      phone: '+919820011002',
      email: 'pat2.cov@example.com',
      gender: 'female',
      source: 'walk_in',
      patientCode: 'PAT-COV-02',
    });
    patient2Id = pat2._id.toString();
  });

  // ==========================================
  // SECTION 1: Missing Validation & Role Cells
  // ==========================================

  describe('Missing Test Cells', () => {
    it('POST /auth/forgot-password returns 400 on invalid email format', async () => {
      const res = await request(app)
        .post('/api/v1/auth/forgot-password')
        .send({ email: 'not-an-email-format' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('GET /doctors returns 400 on invalid query params (page=0 or page=-1)', async () => {
      const res = await request(app).get('/api/v1/doctors?page=-1');
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('GET /doctors/:id returns 400 on malformed ObjectId', async () => {
      const res = await request(app).get('/api/v1/doctors/invalid-object-id');
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('POST /appointments/:id/reschedule & /cancel return 403 when attempted by doctor role', async () => {
      const fakeId = new Types.ObjectId().toString();

      // Reschedule attempted by doctor
      const resResched = await request(app)
        .post(`/api/v1/appointments/${fakeId}/reschedule`)
        .set('Authorization', `Bearer ${doctor1Token}`)
        .send({
          newStart: new Date(Date.now() + 86400000).toISOString(),
          reason: 'Doctor cannot reschedule route directly',
        });
      expect(resResched.status).toBe(403);
      expect(resResched.body.error.code).toBe('FORBIDDEN');

      // Cancel attempted by doctor
      const resCancel = await request(app)
        .post(`/api/v1/appointments/${fakeId}/cancel`)
        .set('Authorization', `Bearer ${doctor1Token}`)
        .send({ reason: 'Doctor cannot cancel via this route' });
      expect(resCancel.status).toBe(403);
      expect(resCancel.body.error.code).toBe('FORBIDDEN');
    });

    it('GET /notes returns 400 when missing patientId query param for staff/admin/doctor', async () => {
      const res = await request(app)
        .get('/api/v1/notes')
        .set('Authorization', `Bearer ${staffToken}`);

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('GET /notes/mine returns 403 when called by non-patient roles (staff or doctor)', async () => {
      const resStaff = await request(app)
        .get('/api/v1/notes/mine')
        .set('Authorization', `Bearer ${staffToken}`);
      expect(resStaff.status).toBe(403);
      expect(resStaff.body.error.code).toBe('FORBIDDEN');

      const resDoc = await request(app)
        .get('/api/v1/notes/mine')
        .set('Authorization', `Bearer ${doctor1Token}`);
      expect(resDoc.status).toBe(403);
      expect(resDoc.body.error.code).toBe('FORBIDDEN');
    });

    it('GET /notes/:id returns 400 on malformed note ID', async () => {
      const res = await request(app)
        .get('/api/v1/notes/invalid-hex-id')
        .set('Authorization', `Bearer ${doctor1Token}`);
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('GET /tasks returns 400 on invalid tab enum and 403 when called by patient', async () => {
      // 400 on invalid tab
      const res400 = await request(app)
        .get('/api/v1/tasks?tab=invalid_tab_name')
        .set('Authorization', `Bearer ${staffToken}`);
      expect(res400.status).toBe(400);
      expect(res400.body.error.code).toBe('VALIDATION_ERROR');

      // 403 for patient
      const res403 = await request(app)
        .get('/api/v1/tasks?tab=today')
        .set('Authorization', `Bearer ${patient1Token}`);
      expect(res403.status).toBe(403);
      expect(res403.body.error.code).toBe('FORBIDDEN');
    });

    it('PATCH /tasks/:id returns 400 on invalid priority and 403 for patient', async () => {
      const fakeId = new Types.ObjectId().toString();

      // 400 on invalid priority
      const res400 = await request(app)
        .patch(`/api/v1/tasks/${fakeId}`)
        .set('Authorization', `Bearer ${staffToken}`)
        .send({ priority: 'urgent_not_allowed' });
      expect(res400.status).toBe(400);
      expect(res400.body.error.code).toBe('VALIDATION_ERROR');

      // 403 for patient
      const res403 = await request(app)
        .patch(`/api/v1/tasks/${fakeId}`)
        .set('Authorization', `Bearer ${patient1Token}`)
        .send({ priority: 'high' });
      expect(res403.status).toBe(403);
      expect(res403.body.error.code).toBe('FORBIDDEN');
    });

    it('GET /notifications returns 400 on invalid read query parameter', async () => {
      const res = await request(app)
        .get('/api/v1/notifications?read=not_a_boolean')
        .set('Authorization', `Bearer ${patient1Token}`);
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('Report endpoints return 400 on invalid date ranges (> 366 days or from > to)', async () => {
      const now = new Date();
      const future = new Date(now.getTime() + 400 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
      const past = new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

      // 1. Leads by source > 366 days
      const resSource = await request(app)
        .get(`/api/v1/reports/leads-by-source?from=${past}&to=${future}`)
        .set('Authorization', `Bearer ${staffToken}`);
      expect(resSource.status).toBe(400);
      expect(resSource.body.error.code).toBe('VALIDATION_ERROR');

      // 2. Funnel inverted range
      const resFunnel = await request(app)
        .get(`/api/v1/reports/funnel?from=${future}&to=${past}`)
        .set('Authorization', `Bearer ${staffToken}`);
      expect(resFunnel.status).toBe(400);
      expect(resFunnel.body.error.code).toBe('VALIDATION_ERROR');

      // 3. Leads over time invalid granularity
      const resGranularity = await request(app)
        .get(`/api/v1/reports/leads-over-time?granularity=monthly`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(resGranularity.status).toBe(400);
      expect(resGranularity.body.error.code).toBe('VALIDATION_ERROR');

      // 4. Doctor workload > 366 days
      const resWorkload = await request(app)
        .get(`/api/v1/reports/doctor-workload?from=${past}&to=${future}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(resWorkload.status).toBe(400);
      expect(resWorkload.body.error.code).toBe('VALIDATION_ERROR');

      // 5. No-shows > 366 days
      const resNoShows = await request(app)
        .get(`/api/v1/reports/no-shows?from=${past}&to=${future}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(resNoShows.status).toBe(400);
      expect(resNoShows.body.error.code).toBe('VALIDATION_ERROR');

      // 6. Top staff inverted dates
      const resTopStaff = await request(app)
        .get(`/api/v1/reports/top-staff?from=${future}&to=${past}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(resTopStaff.status).toBe(400);
      expect(resTopStaff.body.error.code).toBe('VALIDATION_ERROR');

      // 7. My summary > 366 days
      const resMySummary = await request(app)
        .get(`/api/v1/reports/my-summary?from=${past}&to=${future}`)
        .set('Authorization', `Bearer ${doctor1Token}`);
      expect(resMySummary.status).toBe(400);
      expect(resMySummary.body.error.code).toBe('VALIDATION_ERROR');

      // 8. Export CSV missing/invalid type
      const resCsv = await request(app)
        .get('/api/v1/reports/export.csv?type=invalid_type')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(resCsv.status).toBe(400);
      expect(resCsv.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('GET /doctors/me/patients returns 400 on invalid pagination parameters', async () => {
      const res = await request(app)
        .get('/api/v1/doctors/me/patients?page=0')
        .set('Authorization', `Bearer ${doctor1Token}`);
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  // ==========================================
  // SECTION 2: Specific Domain Requirements
  // ==========================================

  describe('Notes Visibility, Finalisation, Deletion & Audit Trail', () => {
    it('clinical notes are visible only to the author doctor; shared notes visible to patient only when not draft; staff/admin see internal only', async () => {
      // Create an appointment between doctor1 and patient1 so doctor1 can write notes
      await Appointment.create({
        patientId: patient1Id,
        doctorId: doctor1DocId,
        bookedBy: patient1UserId,
        start: new Date(Date.now() - 3600000),
        end: new Date(Date.now() - 2700000),
        durationMinutes: 15,
        type: 'in_person',
        status: 'completed',
        tokenNumber: 1,
        fee: 1000,
        queueDate: '2026-11-20',
        appointmentCode: 'APT-COV-01',
      });

      // 1. Doctor1 creates a clinical note
      const resClinical = await request(app)
        .post('/api/v1/notes')
        .set('Authorization', `Bearer ${doctor1Token}`)
        .send({
          patientId: patient1Id,
          body: 'Private diagnostic note for cardiology.',
          visibility: 'clinical',
          isDraft: false,
        });
      expect(resClinical.status).toBe(201);
      const clinicalNoteId = resClinical.body.data.note._id;

      // Author doctor1 can view it
      const resDoc1View = await request(app)
        .get(`/api/v1/notes/${clinicalNoteId}`)
        .set('Authorization', `Bearer ${doctor1Token}`);
      expect(resDoc1View.status).toBe(200);

      // Doctor2 gets 404
      const resDoc2View = await request(app)
        .get(`/api/v1/notes/${clinicalNoteId}`)
        .set('Authorization', `Bearer ${doctor2Token}`);
      expect(resDoc2View.status).toBe(404);

      // Patient gets 404
      const resPatView = await request(app)
        .get(`/api/v1/notes/${clinicalNoteId}`)
        .set('Authorization', `Bearer ${patient1Token}`);
      expect(resPatView.status).toBe(404);

      // Staff and Admin get 404
      const resStaffView = await request(app)
        .get(`/api/v1/notes/${clinicalNoteId}`)
        .set('Authorization', `Bearer ${staffToken}`);
      expect(resStaffView.status).toBe(404);

      const resAdminView = await request(app)
        .get(`/api/v1/notes/${clinicalNoteId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(resAdminView.status).toBe(404);

      // 2. Draft shared note: Patient cannot view draft shared note
      const resDraftShared = await request(app)
        .post('/api/v1/notes')
        .set('Authorization', `Bearer ${doctor1Token}`)
        .send({
          patientId: patient1Id,
          body: 'Draft prescription instructions.',
          visibility: 'shared',
          isDraft: true,
        });
      expect(resDraftShared.status).toBe(201);
      const draftSharedId = resDraftShared.body.data.note._id;

      const resPatDraft = await request(app)
        .get(`/api/v1/notes/${draftSharedId}`)
        .set('Authorization', `Bearer ${patient1Token}`);
      expect(resPatDraft.status).toBe(404);

      // Finalise the shared note
      const resFin = await request(app)
        .post(`/api/v1/notes/${draftSharedId}/finalise`)
        .set('Authorization', `Bearer ${doctor1Token}`);
      expect(resFin.status).toBe(200);

      // Patient can now view the finalised shared note
      const resPatFinal = await request(app)
        .get(`/api/v1/notes/${draftSharedId}`)
        .set('Authorization', `Bearer ${patient1Token}`);
      expect(resPatFinal.status).toBe(200);
      expect(resPatFinal.body.data.note.body).toBe('Draft prescription instructions.');

      // 3. Internal notes: Staff and Admin see internal notes, but never clinical or shared
      const resInternal = await request(app)
        .post('/api/v1/notes')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          patientId: patient1Id,
          body: 'Front desk internal remark.',
          visibility: 'internal',
        });
      expect(resInternal.status).toBe(201);
      const internalId = resInternal.body.data.note._id;

      const resStaffInternal = await request(app)
        .get(`/api/v1/notes/${internalId}`)
        .set('Authorization', `Bearer ${staffToken}`);
      expect(resStaffInternal.status).toBe(200);

      // Staff querying /notes for patient sees ONLY the internal note
      const resStaffList = await request(app)
        .get(`/api/v1/notes?patientId=${patient1Id}`)
        .set('Authorization', `Bearer ${staffToken}`);
      expect(resStaffList.status).toBe(200);
      expect(resStaffList.body.data.notes.length).toBe(1);
      expect(resStaffList.body.data.notes[0]._id).toBe(internalId);
    });

    it('a doctor cannot create a note for a patient without an appointment', async () => {
      // Doctor 2 has NO appointment with Patient 1
      const res = await request(app)
        .post('/api/v1/notes')
        .set('Authorization', `Bearer ${doctor2Token}`)
        .send({
          patientId: patient1Id,
          body: 'Consultation note attempt without prior appointment.',
          visibility: 'clinical',
        });
      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('a finalised note cannot be edited and only draft notes can be deleted', async () => {
      // Create appointment for doctor1 and patient1
      await Appointment.create({
        patientId: patient1Id,
        doctorId: doctor1DocId,
        bookedBy: patient1UserId,
        start: new Date(Date.now() - 3600000),
        end: new Date(Date.now() - 2700000),
        durationMinutes: 15,
        type: 'in_person',
        status: 'completed',
        tokenNumber: 2,
        fee: 1000,
        queueDate: '2026-11-20',
        appointmentCode: 'APT-COV-02',
      });

      // Create draft note
      const resDraft = await request(app)
        .post('/api/v1/notes')
        .set('Authorization', `Bearer ${doctor1Token}`)
        .send({
          patientId: patient1Id,
          body: 'Initial draft note content.',
          visibility: 'shared',
          isDraft: true,
        });
      const noteId = resDraft.body.data.note._id;

      // Update draft note (allowed)
      const resEdit = await request(app)
        .patch(`/api/v1/notes/${noteId}`)
        .set('Authorization', `Bearer ${doctor1Token}`)
        .send({ body: 'Updated draft note content.' });
      expect(resEdit.status).toBe(200);
      expect(resEdit.body.data.note.body).toBe('Updated draft note content.');

      // Finalise note
      await request(app)
        .post(`/api/v1/notes/${noteId}/finalise`)
        .set('Authorization', `Bearer ${doctor1Token}`);

      // Attempting to edit a finalised note returns 400
      const resEditFinal = await request(app)
        .patch(`/api/v1/notes/${noteId}`)
        .set('Authorization', `Bearer ${doctor1Token}`)
        .send({ body: 'Disallowed modification of locked note.' });
      expect(resEditFinal.status).toBe(400);
      expect(resEditFinal.body.error.code).toBe('INVALID_REQUEST');

      // Attempting to delete a finalised note returns 400
      const resDeleteFinal = await request(app)
        .delete(`/api/v1/notes/${noteId}`)
        .set('Authorization', `Bearer ${doctor1Token}`);
      expect(resDeleteFinal.status).toBe(400);
      expect(resDeleteFinal.body.error.code).toBe('INVALID_REQUEST');

      // A fresh draft CAN be deleted
      const resDraft2 = await request(app)
        .post('/api/v1/notes')
        .set('Authorization', `Bearer ${doctor1Token}`)
        .send({
          patientId: patient1Id,
          body: 'Draft note to be deleted.',
          visibility: 'clinical',
          isDraft: true,
        });
      const note2Id = resDraft2.body.data.note._id;

      const resDel2 = await request(app)
        .delete(`/api/v1/notes/${note2Id}`)
        .set('Authorization', `Bearer ${doctor1Token}`);
      expect(resDel2.status).toBe(200);
    });

    it('reading and writing clinical and shared notes creates audit log entries', async () => {
      await Appointment.create({
        patientId: patient1Id,
        doctorId: doctor1DocId,
        bookedBy: patient1UserId,
        start: new Date(Date.now() - 3600000),
        end: new Date(Date.now() - 2700000),
        durationMinutes: 15,
        type: 'in_person',
        status: 'completed',
        tokenNumber: 3,
        fee: 1000,
        queueDate: '2026-11-20',
        appointmentCode: 'APT-COV-03',
      });

      // Write clinical note
      const resCreate = await request(app)
        .post('/api/v1/notes')
        .set('Authorization', `Bearer ${doctor1Token}`)
        .send({
          patientId: patient1Id,
          body: 'Audit logging test for clinical note.',
          visibility: 'clinical',
        });
      const noteId = resCreate.body.data.note._id;

      // Verify audit log for creation
      const createLog = await AuditLog.findOne({
        action: 'NOTE_CREATED',
        entityId: noteId,
      });
      expect(createLog).not.toBeNull();
      expect(createLog?.actorId.toString()).toBe(doctor1UserId);

      // Read note
      await request(app)
        .get(`/api/v1/notes/${noteId}`)
        .set('Authorization', `Bearer ${doctor1Token}`);

      const readLog = await AuditLog.findOne({
        action: 'NOTE_READ',
        entityId: noteId,
      });
      expect(readLog).not.toBeNull();
      expect(readLog?.actorId.toString()).toBe(doctor1UserId);
    });
  });

  describe('Tasks Assignment, Tabs & Access Controls', () => {
    it('a doctor cannot assign a task to someone else; doctors can assign only to themselves', async () => {
      // Create appointment between doctor1 and patient1 so patient1 is doctor1's patient
      await Appointment.create({
        patientId: patient1Id,
        doctorId: doctor1DocId,
        bookedBy: patient1UserId,
        start: new Date(Date.now() - 3600000),
        end: new Date(Date.now() - 2700000),
        durationMinutes: 15,
        type: 'in_person',
        status: 'completed',
        tokenNumber: 4,
        fee: 1000,
        queueDate: '2026-11-20',
        appointmentCode: 'APT-COV-04',
      });

      // Doctor 1 tries to assign a task to Staff
      const resDisallowed = await request(app)
        .post('/api/v1/tasks')
        .set('Authorization', `Bearer ${doctor1Token}`)
        .send({
          title: 'Disallowed assignment',
          patientId: patient1Id,
          assignedTo: staffId,
          dueDate: new Date(Date.now() + 86400000).toISOString(),
          priority: 'medium',
        });
      expect(resDisallowed.status).toBe(403);
      expect(resDisallowed.body.error.code).toBe('FORBIDDEN');

      // Doctor 1 assigns to themselves (permitted)
      const resAllowed = await request(app)
        .post('/api/v1/tasks')
        .set('Authorization', `Bearer ${doctor1Token}`)
        .send({
          title: 'Doctor self assigned task',
          patientId: patient1Id,
          assignedTo: doctor1UserId,
          dueDate: new Date(Date.now() + 86400000).toISOString(),
          priority: 'high',
        });
      expect(resAllowed.status).toBe(201);
      expect(resAllowed.body.data.task.assignedTo).toBe(doctor1UserId);
    });

    it('only assignee, creator, staff, or admin can change a task', async () => {
      // Staff creates task assigned to Doctor 1
      const resCreate = await request(app)
        .post('/api/v1/tasks')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          title: 'Staff created task',
          patientId: patient1Id,
          assignedTo: doctor1UserId,
          dueDate: new Date(Date.now() + 86400000).toISOString(),
          priority: 'low',
        });
      const taskId = resCreate.body.data.task._id;

      // Doctor 2 (unrelated) attempts to complete task -> returns 404 (ownership security rule)
      const resDoc2 = await request(app)
        .post(`/api/v1/tasks/${taskId}/complete`)
        .set('Authorization', `Bearer ${doctor2Token}`);
      expect(resDoc2.status).toBe(404);

      // Assignee (Doctor 1) completes task -> 200
      const resDoc1 = await request(app)
        .post(`/api/v1/tasks/${taskId}/complete`)
        .set('Authorization', `Bearer ${doctor1Token}`);
      expect(resDoc1.status).toBe(200);
      expect(resDoc1.body.data.task.status).toBe('completed');

      // Creator (Staff) reopens task -> 200
      const resReopen = await request(app)
        .post(`/api/v1/tasks/${taskId}/reopen`)
        .set('Authorization', `Bearer ${staffToken}`);
      expect(resReopen.status).toBe(200);
      expect(resReopen.body.data.task.status).toBe('open');

      // Admin updates task -> 200
      const resAdminUpdate = await request(app)
        .patch(`/api/v1/tasks/${taskId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ priority: 'high' });
      expect(resAdminUpdate.status).toBe(200);
      expect(resAdminUpdate.body.data.task.priority).toBe('high');
    });

    it('tasks categorise into today, upcoming, and overdue around midnight Asia/Kolkata', async () => {
      const now = new Date();
      const kolkataParts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(now);

      const todayStart = new Date(`${kolkataParts}T00:00:00+05:30`);
      const todayDue = new Date(todayStart.getTime() + 10 * 3600000); // 10:00 AM Kolkata today
      const upcomingDue = new Date(todayStart.getTime() + 30 * 3600000); // Tomorrow Kolkata
      const overdueDue = new Date(todayStart.getTime() - 10 * 3600000); // Yesterday Kolkata

      // Create 1 today task
      await Task.create({
        title: 'Today Task',
        assignedTo: staffId,
        createdBy: staffId,
        patientId: patient1Id,
        dueDate: todayDue,
        status: 'open',
        priority: 'high',
      });

      // Create 1 upcoming task
      await Task.create({
        title: 'Upcoming Task',
        assignedTo: staffId,
        createdBy: staffId,
        patientId: patient1Id,
        dueDate: upcomingDue,
        status: 'open',
        priority: 'medium',
      });

      // Create 1 overdue task
      await Task.create({
        title: 'Overdue Task',
        assignedTo: staffId,
        createdBy: staffId,
        patientId: patient1Id,
        dueDate: overdueDue,
        status: 'open',
        priority: 'low',
      });

      // Query today tab
      const resToday = await request(app)
        .get('/api/v1/tasks?tab=today')
        .set('Authorization', `Bearer ${staffToken}`);
      expect(resToday.status).toBe(200);
      expect(resToday.body.data.tasks.some((t: any) => t.title === 'Today Task')).toBe(true);
      expect(resToday.body.data.tasks.some((t: any) => t.title === 'Upcoming Task')).toBe(false);

      // Query upcoming tab
      const resUpcoming = await request(app)
        .get('/api/v1/tasks?tab=upcoming')
        .set('Authorization', `Bearer ${staffToken}`);
      expect(resUpcoming.status).toBe(200);
      expect(resUpcoming.body.data.tasks.some((t: any) => t.title === 'Upcoming Task')).toBe(true);

      // Query overdue tab
      const resOverdue = await request(app)
        .get('/api/v1/tasks?tab=overdue')
        .set('Authorization', `Bearer ${staffToken}`);
      expect(resOverdue.status).toBe(200);
      expect(resOverdue.body.data.tasks.some((t: any) => t.title === 'Overdue Task')).toBe(true);
    });
  });

  describe('Notifications Privacy & Resilient Booking', () => {
    it("a user can never read, mark, or delete another user's notification", async () => {
      // Create notification for Patient 1
      const notif = await Notification.create({
        userId: patient1UserId,
        type: 'general',
        title: 'Personal Notification',
        message: 'Confidential appointment details',
        read: false,
      });
      const notifId = notif._id.toString();

      // Patient 2 attempts to mark as read -> returns 404
      const resMark = await request(app)
        .patch(`/api/v1/notifications/${notifId}/read`)
        .set('Authorization', `Bearer ${patient2Token}`);
      expect(resMark.status).toBe(404);

      // Patient 2 attempts to delete notification -> returns 404
      const resDel = await request(app)
        .delete(`/api/v1/notifications/${notifId}`)
        .set('Authorization', `Bearer ${patient2Token}`);
      expect(resDel.status).toBe(404);

      // Patient 1 (owner) marks as read -> 200
      const resOwner = await request(app)
        .patch(`/api/v1/notifications/${notifId}/read`)
        .set('Authorization', `Bearer ${patient1Token}`);
      expect(resOwner.status).toBe(200);
      expect(resOwner.body.data.notification.read).toBe(true);
    });

    it('a failure inside notify does not break an appointment booking', async () => {
      // Mock Notification.create to deliberately fail during dispatch
      const createSpy = vi.spyOn(Notification, 'create').mockRejectedValueOnce(new Error('Notification DB failure'));

      // Schedule appointment tomorrow 10:00 AM
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      // Ensure weekday Monday-Friday
      while (tomorrow.getDay() === 0 || tomorrow.getDay() === 6) {
        tomorrow.setDate(tomorrow.getDate() + 1);
      }
      tomorrow.setHours(10, 0, 0, 0);

      const res = await request(app)
        .post('/api/v1/appointments')
        .set('Authorization', `Bearer ${patient1Token}`)
        .send({
          patientId: patient1Id,
          doctorId: doctor1DocId,
          start: tomorrow.toISOString(),
          type: 'in_person',
        });

      // Appointment booking must succeed despite notification failure
      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.appointment.tokenNumber).toBeDefined();

      createSpy.mockRestore();
    });
  });

  describe('Reports Fixtures, Access & Sanitisation', () => {
    it('staff cannot call admin-only reports', async () => {
      const adminOnlyEndpoints = [
        '/api/v1/reports/leads-over-time',
        '/api/v1/reports/doctor-workload',
        '/api/v1/reports/no-shows',
        '/api/v1/reports/top-staff',
        '/api/v1/reports/export.csv?type=leads',
      ];

      for (const endpoint of adminOnlyEndpoints) {
        const res = await request(app)
          .get(endpoint)
          .set('Authorization', `Bearer ${staffToken}`);
        expect(res.status).toBe(403);
        expect(res.body.error.code).toBe('FORBIDDEN');
      }
    });

    it('CSV cells beginning with =, +, -, @, \\t, or \\r are neutralised with a leading quote and write an audit log', async () => {
      // Create lead with formula injection strings using valid enum source: 'website'
      await Lead.create({
        name: '=cmd|"/C calc"!A0',
        phone: '+919820011999',
        email: 'formula@example.com',
        source: 'website',
        stage: 'new',
        interest: '@SUM(1+1)',
      });

      const res = await request(app)
        .get('/api/v1/reports/export.csv?type=leads')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('text/csv');

      const csvText = res.text;
      // Formula cells should start with '= or '@
      expect(csvText).toContain("'=cmd");
      expect(csvText).toContain("'@SUM");
      expect(csvText).toContain("'+919820011999");

      // Verify audit log entry was created for export
      const exportLog = await AuditLog.findOne({
        action: 'REPORT_EXPORTED',
        role: 'admin',
      });
      expect(exportLog).not.toBeNull();
      expect(exportLog?.meta?.type).toBe('leads');
    });

    it('report metrics match hand-built fixtures accurately', async () => {
      // Seed 2 leads: 1 closed, 1 new with valid enum sources
      await Lead.create({
        name: 'Lead One',
        phone: '+919820011111',
        source: 'website',
        stage: 'closed',
        createdAt: new Date(),
      });
      await Lead.create({
        name: 'Lead Two',
        phone: '+919820022222',
        source: 'referral',
        stage: 'new',
        createdAt: new Date(),
      });

      const resFunnel = await request(app)
        .get('/api/v1/reports/funnel')
        .set('Authorization', `Bearer ${staffToken}`);

      expect(resFunnel.status).toBe(200);
      const stages = resFunnel.body.data.stages;
      const closedStage = stages.find((s: any) => s.stage === 'closed');
      const newStage = stages.find((s: any) => s.stage === 'new');
      expect(closedStage.count).toBe(1);
      expect(newStage.count).toBe(1);
    });
  });

  describe('Settings Protection & Scheduling Horizon Enforcement', () => {
    it('public settings endpoint never exposes private fields (cancellationWindowHours, maxBookingDaysAhead)', async () => {
      const res = await request(app).get('/api/v1/settings/public');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      const settings = res.body.data.settings;
      expect(settings.clinicName).toBeDefined();
      expect(settings.address).toBeDefined();
      expect(settings.phone).toBeDefined();
      expect(settings.workingHours).toBeDefined();

      // Private configuration MUST NOT leak
      expect(settings.cancellationWindowHours).toBeUndefined();
      expect(settings.maxBookingDaysAhead).toBeUndefined();
    });

    it('changing cancellationWindowHours and maxBookingDaysAhead affects real booking and cancellation rules', async () => {
      // 1. Update settings: set maxBookingDaysAhead to 5 days, cancellationWindowHours to 12 hours
      const resPut = await request(app)
        .put('/api/v1/settings')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          clinicName: 'Dynamic Settings Clinic',
          cancellationWindowHours: 12,
          maxBookingDaysAhead: 5,
        });
      expect(resPut.status).toBe(200);

      // 2. Attempt to book appointment 10 days in advance (exceeds new maxBookingDaysAhead = 5)
      const tenDaysAhead = new Date();
      tenDaysAhead.setDate(tenDaysAhead.getDate() + 10);
      while (tenDaysAhead.getDay() === 0 || tenDaysAhead.getDay() === 6) {
        tenDaysAhead.setDate(tenDaysAhead.getDate() + 1);
      }
      tenDaysAhead.setHours(11, 0, 0, 0);

      const resFarBooking = await request(app)
        .post('/api/v1/appointments')
        .set('Authorization', `Bearer ${patient1Token}`)
        .send({
          patientId: patient1Id,
          doctorId: doctor1DocId,
          start: tenDaysAhead.toISOString(),
          type: 'in_person',
        });

      expect(resFarBooking.status).toBe(400);
      expect(resFarBooking.body.error.code).toBe('INVALID_REQUEST');

      // 3. Attempt to cancel appointment starting in 6 hours (forbidden under 12-hour window)
      const sixHoursAhead = new Date(Date.now() + 6 * 3600000);
      const apptShort = await Appointment.create({
        patientId: patient1Id,
        doctorId: doctor1DocId,
        bookedBy: patient1UserId,
        start: sixHoursAhead,
        end: new Date(sixHoursAhead.getTime() + 15 * 60000),
        durationMinutes: 15,
        type: 'in_person',
        status: 'booked',
        tokenNumber: 99,
        fee: 1000,
        queueDate: '2026-11-20',
        appointmentCode: 'APT-COV-99',
      });

      const resCancel = await request(app)
        .post(`/api/v1/appointments/${apptShort._id}/cancel`)
        .set('Authorization', `Bearer ${patient1Token}`)
        .send({ reason: 'Cancelling inside 12-hour window' });

      expect(resCancel.status).toBe(400);
      expect(resCancel.body.error.code).toBe('INVALID_REQUEST');
      expect(resCancel.body.error.message).toContain('12 hours');
    });
  });

  describe('Doctor Patient List Filtering & Medical Privacy', () => {
    it('returns only patients who have appointments with the calling doctor, omitting clinical notes', async () => {
      // Patient 1 has an appointment with Doctor 1
      await Appointment.create({
        patientId: patient1Id,
        doctorId: doctor1DocId,
        bookedBy: patient1UserId,
        start: new Date(Date.now() - 7200000),
        end: new Date(Date.now() - 6300000),
        durationMinutes: 15,
        type: 'in_person',
        status: 'completed',
        tokenNumber: 10,
        fee: 1000,
        queueDate: '2026-11-20',
        appointmentCode: 'APT-COV-10',
      });

      // Doctor 1 creates a clinical note for Patient 1
      await Note.create({
        patientId: patient1Id,
        authorId: doctor1UserId,
        body: 'Sensitive cardiac diagnosis details',
        visibility: 'clinical',
        isDraft: false,
      });

      // Doctor 1 queries GET /doctors/me/patients
      const resDoc1 = await request(app)
        .get('/api/v1/doctors/me/patients')
        .set('Authorization', `Bearer ${doctor1Token}`);

      expect(resDoc1.status).toBe(200);
      const patients = resDoc1.body.data.patients;
      expect(patients.length).toBe(1);
      expect(patients[0]._id).toBe(patient1Id);
      expect(patients[0].name).toBe('Patient One');

      // CRITICAL: Ensure no clinical note, notes array, or diagnosis is exposed
      expect(patients[0].notes).toBeUndefined();
      expect(patients[0].clinicalNotes).toBeUndefined();
      expect(patients[0].diagnosis).toBeUndefined();

      // Doctor 2 queries GET /doctors/me/patients (has NO appointments with Patient 1)
      const resDoc2 = await request(app)
        .get('/api/v1/doctors/me/patients')
        .set('Authorization', `Bearer ${doctor2Token}`);

      expect(resDoc2.status).toBe(200);
      expect(resDoc2.body.data.patients.length).toBe(0);
    });
  });

  describe('Universal Validation, Rate Limiting & Filter Edge Cases', () => {
    afterEach(() => {
      delete process.env.RATE_LIMIT_MAX_APPOINTMENTS;
      delete process.env.RATE_LIMIT_MAX_SENSITIVE;
      delete process.env.RATE_LIMIT_MAX_AUTH;
      delete process.env.RATE_LIMIT_MAX_ENQUIRY;
      delete process.env.RATE_LIMIT_MAX_DOCTORS;
      delete process.env.RATE_LIMIT_MAX_API;
    });

    describe('Auth Login Validation & Edge Cases', () => {
      it('returns 400 VALIDATION_ERROR on POST /auth/login with missing body', async () => {
        const res = await request(app).post('/api/v1/auth/login').send({});
        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
        expect(res.body.error.fields).toBeDefined();
        expect(res.body.error.fields.email).toBeDefined();
        expect(res.body.error.fields.password).toBeDefined();
      });

      it('returns 400 VALIDATION_ERROR on POST /auth/login with malformed body', async () => {
        const res = await request(app).post('/api/v1/auth/login').send({
          email: 'not-an-email',
          password: '',
        });
        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
        expect(res.body.error.fields.email).toBeDefined();
      });
    });

    describe('Rate Limiter 429 Violations', () => {
      it('enforces 429 RATE_LIMIT_EXCEEDED on POST /appointments', async () => {
        process.env.RATE_LIMIT_MAX_APPOINTMENTS = '1';

        const futureSlot = new Date(Date.now() + 24 * 3600000);
        while (futureSlot.getDay() === 0 || futureSlot.getDay() === 6) {
          futureSlot.setDate(futureSlot.getDate() + 1);
        }
        futureSlot.setHours(10, 0, 0, 0);

        // First booking attempt
        await request(app)
          .post('/api/v1/appointments')
          .set('Authorization', `Bearer ${patient1Token}`)
          .send({
            doctorId: doctor1DocId,
            start: futureSlot.toISOString(),
          });

        // Second booking attempt exceeds rate limit
        const resLimited = await request(app)
          .post('/api/v1/appointments')
          .set('Authorization', `Bearer ${patient1Token}`)
          .send({
            doctorId: doctor1DocId,
            start: futureSlot.toISOString(),
          });

        expect(resLimited.status).toBe(429);
        expect(resLimited.body.success).toBe(false);
        expect(resLimited.body.error.code).toBe('RATE_LIMIT_EXCEEDED');
      });

      it('enforces 429 on forgot-password, reset-password, and resend-verification', async () => {
        process.env.RATE_LIMIT_MAX_SENSITIVE = '1';

        // 1. forgot-password
        await request(app).post('/api/v1/auth/forgot-password').send({ email: 'admin.cov@example.com' });
        const resForgotLimited = await request(app).post('/api/v1/auth/forgot-password').send({ email: 'admin.cov@example.com' });
        expect(resForgotLimited.status).toBe(429);
        expect(resForgotLimited.body.error.code).toBe('RATE_LIMIT_EXCEEDED');

        // 2. reset-password
        const resResetLimited = await request(app).post('/api/v1/auth/reset-password').send({ token: 'abc', password: 'Password123!' });
        expect(resResetLimited.status).toBe(429);
        expect(resResetLimited.body.error.code).toBe('RATE_LIMIT_EXCEEDED');

        // 3. resend-verification
        const resResendLimited = await request(app).post('/api/v1/auth/resend-verification').send({ email: 'patient.cov@example.com' });
        expect(resResendLimited.status).toBe(429);
        expect(resResendLimited.body.error.code).toBe('RATE_LIMIT_EXCEEDED');
      });

      it('enforces 429 on authLimiter (POST /auth/login)', async () => {
        process.env.RATE_LIMIT_MAX_AUTH = '1';

        // 1st failed attempt
        await request(app).post('/api/v1/auth/login').send({ email: 'unknown@example.com', password: 'WrongPassword123!' });
        // 2nd failed attempt -> rate limited
        const resLoginLimited = await request(app).post('/api/v1/auth/login').send({ email: 'unknown@example.com', password: 'WrongPassword123!' });
        expect(resLoginLimited.status).toBe(429);
        expect(resLoginLimited.body.error.code).toBe('RATE_LIMIT_EXCEEDED');
      });

      it('enforces 429 on publicEnquiryLimiter (POST /public/enquiries)', async () => {
        process.env.RATE_LIMIT_MAX_ENQUIRY = '1';

        await request(app).post('/api/v1/public/enquiries').send({
          name: 'Enquiry One',
          phone: '+919820011222',
          concern: 'Skin rash',
        });

        const resLimited = await request(app).post('/api/v1/public/enquiries').send({
          name: 'Enquiry Two',
          phone: '+919820011223',
          concern: 'Followup',
        });
        expect(resLimited.status).toBe(429);
        expect(resLimited.body.error.code).toBe('RATE_LIMIT_EXCEEDED');
      });
    });

    describe('Appointment 404 for Unknown Doctor or Patient', () => {
      it('returns 404 NOT_FOUND when booking for non-existent doctor', async () => {
        const fakeDoctorId = new Types.ObjectId().toString();
        const futureSlot = new Date(Date.now() + 24 * 3600000);
        futureSlot.setHours(10, 0, 0, 0);

        const res = await request(app)
          .post('/api/v1/appointments')
          .set('Authorization', `Bearer ${patient1Token}`)
          .send({
            doctorId: fakeDoctorId,
            start: futureSlot.toISOString(),
          });

        expect(res.status).toBe(404);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('NOT_FOUND');
        expect(res.body.error.message).toContain('Doctor not found');
      });

      it('returns 404 NOT_FOUND when staff books for non-existent patient', async () => {
        const fakePatientId = new Types.ObjectId().toString();
        const futureSlot = new Date(Date.now() + 24 * 3600000);
        futureSlot.setHours(10, 0, 0, 0);

        const res = await request(app)
          .post('/api/v1/appointments')
          .set('Authorization', `Bearer ${staffToken}`)
          .send({
            patientId: fakePatientId,
            doctorId: doctor1DocId,
            start: futureSlot.toISOString(),
          });

        expect(res.status).toBe(404);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('NOT_FOUND');
        expect(res.body.error.message).toContain('Patient record not found');
      });
    });

    describe('Query Filter 400 Validation on Appointments, Summary and Leads', () => {
      it('returns 400 VALIDATION_ERROR on GET /appointments with invalid status, date or page', async () => {
        // Invalid status
        const resStatus = await request(app)
          .get('/api/v1/appointments?status=nonexistent_status')
          .set('Authorization', `Bearer ${staffToken}`);
        expect(resStatus.status).toBe(400);
        expect(resStatus.body.error.code).toBe('VALIDATION_ERROR');

        // Invalid date format
        const resDate = await request(app)
          .get('/api/v1/appointments?date=20-11-2026')
          .set('Authorization', `Bearer ${staffToken}`);
        expect(resDate.status).toBe(400);
        expect(resDate.body.error.code).toBe('VALIDATION_ERROR');

        // Invalid page <= 0
        const resPage = await request(app)
          .get('/api/v1/appointments?page=0')
          .set('Authorization', `Bearer ${staffToken}`);
        expect(resPage.status).toBe(400);
        expect(resPage.body.error.code).toBe('VALIDATION_ERROR');
      });

      it('returns 400 VALIDATION_ERROR on GET /appointments/summary with invalid date', async () => {
        const res = await request(app)
          .get('/api/v1/appointments/summary?date=invalid-date')
          .set('Authorization', `Bearer ${staffToken}`);
        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
      });

      it('returns 400 VALIDATION_ERROR on GET /leads with invalid stage, source or page', async () => {
        // Invalid stage
        const resStage = await request(app)
          .get('/api/v1/leads?stage=nonexistent_stage')
          .set('Authorization', `Bearer ${staffToken}`);
        expect(resStage.status).toBe(400);
        expect(resStage.body.error.code).toBe('VALIDATION_ERROR');

        // Invalid source
        const resSource = await request(app)
          .get('/api/v1/leads?source=nonexistent_source')
          .set('Authorization', `Bearer ${staffToken}`);
        expect(resSource.status).toBe(400);
        expect(resSource.body.error.code).toBe('VALIDATION_ERROR');

        // Invalid page <= 0
        const resPage = await request(app)
          .get('/api/v1/leads?page=0')
          .set('Authorization', `Bearer ${staffToken}`);
        expect(resPage.status).toBe(400);
        expect(resPage.body.error.code).toBe('VALIDATION_ERROR');
      });
    });

    describe('Universal Invalid ObjectId Path Parameter Validation (400 on Every Route)', () => {
      it('returns consistent 400 VALIDATION_ERROR for invalid ObjectId on users', async () => {
        const resPatch = await request(app)
          .patch('/api/v1/users/not-an-object-id')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ name: 'Valid Name' });
        expect(resPatch.status).toBe(400);
        expect(resPatch.body.error.code).toBe('VALIDATION_ERROR');
        expect(resPatch.body.error.fields.id).toBe('Invalid ID format');

        const resBlock = await request(app)
          .post('/api/v1/users/not-an-object-id/block')
          .set('Authorization', `Bearer ${adminToken}`);
        expect(resBlock.status).toBe(400);
        expect(resBlock.body.error.code).toBe('VALIDATION_ERROR');
        expect(resBlock.body.error.fields.id).toBe('Invalid ID format');
      });

      it('returns consistent 400 VALIDATION_ERROR for invalid ObjectId on patients', async () => {
        const resGet = await request(app)
          .get('/api/v1/patients/not-an-object-id')
          .set('Authorization', `Bearer ${staffToken}`);
        expect(resGet.status).toBe(400);
        expect(resGet.body.error.code).toBe('VALIDATION_ERROR');
        expect(resGet.body.error.fields.id).toBe('Invalid ID format');

        const resTimeline = await request(app)
          .get('/api/v1/patients/not-an-object-id/timeline')
          .set('Authorization', `Bearer ${staffToken}`);
        expect(resTimeline.status).toBe(400);
        expect(resTimeline.body.error.code).toBe('VALIDATION_ERROR');
        expect(resTimeline.body.error.fields.id).toBe('Invalid ID format');
      });

      it('returns consistent 400 VALIDATION_ERROR for invalid ObjectId on leads', async () => {
        const resGet = await request(app)
          .get('/api/v1/leads/not-an-object-id')
          .set('Authorization', `Bearer ${staffToken}`);
        expect(resGet.status).toBe(400);
        expect(resGet.body.error.code).toBe('VALIDATION_ERROR');
        expect(resGet.body.error.fields.id).toBe('Invalid ID format');

        const resStage = await request(app)
          .post('/api/v1/leads/not-an-object-id/stage')
          .set('Authorization', `Bearer ${staffToken}`)
          .send({ stage: 'contacted' });
        expect(resStage.status).toBe(400);
        expect(resStage.body.error.code).toBe('VALIDATION_ERROR');
        expect(resStage.body.error.fields.id).toBe('Invalid ID format');
      });

      it('returns consistent 400 VALIDATION_ERROR for invalid ObjectId on appointments', async () => {
        const resGet = await request(app)
          .get('/api/v1/appointments/not-an-object-id')
          .set('Authorization', `Bearer ${patient1Token}`);
        expect(resGet.status).toBe(400);
        expect(resGet.body.error.code).toBe('VALIDATION_ERROR');
        expect(resGet.body.error.fields.id).toBe('Invalid ID format');

        const resCancel = await request(app)
          .post('/api/v1/appointments/not-an-object-id/cancel')
          .set('Authorization', `Bearer ${patient1Token}`)
          .send({ reason: 'Cancelling' });
        expect(resCancel.status).toBe(400);
        expect(resCancel.body.error.code).toBe('VALIDATION_ERROR');
        expect(resCancel.body.error.fields.id).toBe('Invalid ID format');
      });

      it('returns consistent 400 VALIDATION_ERROR for invalid ObjectId on tasks', async () => {
        const resGet = await request(app)
          .get('/api/v1/tasks/not-an-object-id')
          .set('Authorization', `Bearer ${staffToken}`);
        expect(resGet.status).toBe(400);
        expect(resGet.body.error.code).toBe('VALIDATION_ERROR');
        expect(resGet.body.error.fields.id).toBe('Invalid ID format');

        const resComplete = await request(app)
          .post('/api/v1/tasks/not-an-object-id/complete')
          .set('Authorization', `Bearer ${staffToken}`);
        expect(resComplete.status).toBe(400);
        expect(resComplete.body.error.code).toBe('VALIDATION_ERROR');
        expect(resComplete.body.error.fields.id).toBe('Invalid ID format');
      });

      it('returns consistent 400 VALIDATION_ERROR for invalid ObjectId on notes', async () => {
        const resGet = await request(app)
          .get('/api/v1/notes/not-an-object-id')
          .set('Authorization', `Bearer ${doctor1Token}`);
        expect(resGet.status).toBe(400);
        expect(resGet.body.error.code).toBe('VALIDATION_ERROR');
        expect(resGet.body.error.fields.id).toBe('Invalid ID format');

        const resFinalise = await request(app)
          .post('/api/v1/notes/not-an-object-id/finalise')
          .set('Authorization', `Bearer ${doctor1Token}`);
        expect(resFinalise.status).toBe(400);
        expect(resFinalise.body.error.code).toBe('VALIDATION_ERROR');
        expect(resFinalise.body.error.fields.id).toBe('Invalid ID format');
      });

      it('returns consistent 400 VALIDATION_ERROR for invalid ObjectId on notifications', async () => {
        const resPatch = await request(app)
          .patch('/api/v1/notifications/not-an-object-id/read')
          .set('Authorization', `Bearer ${patient1Token}`);
        expect(resPatch.status).toBe(400);
        expect(resPatch.body.error.code).toBe('VALIDATION_ERROR');
        expect(resPatch.body.error.fields.id).toBe('Invalid ID format');

        const resDelete = await request(app)
          .delete('/api/v1/notifications/not-an-object-id')
          .set('Authorization', `Bearer ${patient1Token}`);
        expect(resDelete.status).toBe(400);
        expect(resDelete.body.error.code).toBe('VALIDATION_ERROR');
        expect(resDelete.body.error.fields.id).toBe('Invalid ID format');
      });

      it('returns consistent 400 VALIDATION_ERROR for invalid ObjectId on doctors', async () => {
        const resGet = await request(app).get('/api/v1/doctors/not-an-object-id');
        expect(resGet.status).toBe(400);
        expect(resGet.body.error.code).toBe('VALIDATION_ERROR');
        expect(resGet.body.error.fields.id).toBe('Invalid ID format');

        const resSlots = await request(app).get('/api/v1/doctors/not-an-object-id/slots?date=2026-11-20');
        expect(resSlots.status).toBe(400);
        expect(resSlots.body.error.code).toBe('VALIDATION_ERROR');
        expect(resSlots.body.error.fields.id).toBe('Invalid ID format');
      });
    });

    describe('Universal Invalid Query Values (Page, Limit, Dates, Enums)', () => {
      it('rejects invalid query values across modules with 400 VALIDATION_ERROR', async () => {
        // Users invalid page & role
        const resUsersPage = await request(app)
          .get('/api/v1/users?page=-1')
          .set('Authorization', `Bearer ${adminToken}`);
        expect(resUsersPage.status).toBe(400);
        expect(resUsersPage.body.error.code).toBe('VALIDATION_ERROR');

        const resUsersRole = await request(app)
          .get('/api/v1/users?role=superadmin')
          .set('Authorization', `Bearer ${adminToken}`);
        expect(resUsersRole.status).toBe(400);
        expect(resUsersRole.body.error.code).toBe('VALIDATION_ERROR');

        // Patients invalid limit & status
        const resPatientsLimit = await request(app)
          .get('/api/v1/patients?limit=999')
          .set('Authorization', `Bearer ${staffToken}`);
        expect(resPatientsLimit.status).toBe(400);
        expect(resPatientsLimit.body.error.code).toBe('VALIDATION_ERROR');

        const resPatientsStatus = await request(app)
          .get('/api/v1/patients?status=invalid_status')
          .set('Authorization', `Bearer ${staffToken}`);
        expect(resPatientsStatus.status).toBe(400);
        expect(resPatientsStatus.body.error.code).toBe('VALIDATION_ERROR');

        // Tasks invalid tab & priority
        const resTasksTab = await request(app)
          .get('/api/v1/tasks?tab=invalid_tab')
          .set('Authorization', `Bearer ${staffToken}`);
        expect(resTasksTab.status).toBe(400);
        expect(resTasksTab.body.error.code).toBe('VALIDATION_ERROR');

        const resTasksPriority = await request(app)
          .get('/api/v1/tasks?priority=extreme')
          .set('Authorization', `Bearer ${staffToken}`);
        expect(resTasksPriority.status).toBe(400);
        expect(resTasksPriority.body.error.code).toBe('VALIDATION_ERROR');

        // Notes invalid page
        const resNotesPage = await request(app)
          .get('/api/v1/notes?page=0')
          .set('Authorization', `Bearer ${doctor1Token}`);
        expect(resNotesPage.status).toBe(400);
        expect(resNotesPage.body.error.code).toBe('VALIDATION_ERROR');

        // Notifications invalid read boolean & page
        const resNotifRead = await request(app)
          .get('/api/v1/notifications?read=maybe')
          .set('Authorization', `Bearer ${patient1Token}`);
        expect(resNotifRead.status).toBe(400);
        expect(resNotifRead.body.error.code).toBe('VALIDATION_ERROR');

        const resNotifPage = await request(app)
          .get('/api/v1/notifications?page=0')
          .set('Authorization', `Bearer ${patient1Token}`);
        expect(resNotifPage.status).toBe(400);
        expect(resNotifPage.body.error.code).toBe('VALIDATION_ERROR');

        // Doctors invalid page
        const resDocPage = await request(app).get('/api/v1/doctors?page=0');
        expect(resDocPage.status).toBe(400);
        expect(resDocPage.body.error.code).toBe('VALIDATION_ERROR');

        // Doctors admin invalid approvalStatus
        const resDocAdmin = await request(app)
          .get('/api/v1/doctors/admin/list?approvalStatus=revoked')
          .set('Authorization', `Bearer ${adminToken}`);
        expect(resDocAdmin.status).toBe(400);
        expect(resDocAdmin.body.error.code).toBe('VALIDATION_ERROR');

        // Reports invalid dates and enums
        const resRepSummary = await request(app)
          .get('/api/v1/reports/summary?from=not-a-date')
          .set('Authorization', `Bearer ${staffToken}`);
        expect(resRepSummary.status).toBe(400);
        expect(resRepSummary.body.error.code).toBe('VALIDATION_ERROR');

        const resRepGran = await request(app)
          .get('/api/v1/reports/leads-over-time?granularity=monthly')
          .set('Authorization', `Bearer ${adminToken}`);
        expect(resRepGran.status).toBe(400);
        expect(resRepGran.body.error.code).toBe('VALIDATION_ERROR');

        const resRepCsv = await request(app)
          .get('/api/v1/reports/export.csv?type=billing')
          .set('Authorization', `Bearer ${adminToken}`);
        expect(resRepCsv.status).toBe(400);
        expect(resRepCsv.body.error.code).toBe('VALIDATION_ERROR');
      });
    });
  });
});
