import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { connectTestDB, disconnectTestDB, clearTestDB } from './testHelper.js';
import { UserModel } from '../src/modules/user/user.model.js';
import { Doctor } from '../src/modules/doctor/doctor.model.js';
import { Patient } from '../src/modules/patient/patient.model.js';
import { Appointment } from '../src/modules/appointment/appointment.model.js';
import { Note } from '../src/modules/note/note.model.js';
import { Activity } from '../src/modules/activity/activity.model.js';
import { AuditLog } from '../src/modules/auditLog/auditLog.model.js';
import { signAccess } from '../src/utils/jwt.js';
import { hashPassword } from '../src/utils/password.js';

describe('Notes Module Integration Tests', () => {
  beforeAll(async () => {
    await connectTestDB();
  });

  afterAll(async () => {
    await disconnectTestDB();
  });

  beforeEach(async () => {
    await clearTestDB();
  });

  async function createUser(role: 'admin' | 'staff' | 'patient' | 'doctor', email: string, name = 'Test User') {
    const passwordHash = await hashPassword('SecurePass123!');
    return UserModel.create({
      name,
      email,
      phone: '+919820011225',
      passwordHash,
      role,
      status: 'active',
      emailVerified: true,
      failedLogins: 0,
      refreshTokenHashes: [],
    });
  }

  async function createDoctorProfile(userId: any, regNo: string) {
    return Doctor.create({
      userId,
      specialty: 'Cardiology',
      qualifications: ['MBBS', 'MD'],
      registrationNo: regNo,
      experienceYears: 10,
      languages: ['English', 'Hindi'],
      consultationFee: 800,
      clinicRoom: 'Room 201',
      slotMinutes: 15,
      approvalStatus: 'approved',
      weeklyAvailability: [],
    });
  }

  describe('POST /api/v1/notes (Creation & Access Rules)', () => {
    it('doctor can create clinical note for a patient they have an appointment with', async () => {
      const docUser = await createUser('doctor', 'dr1@test.com', 'Dr. Author');
      const doctor = await createDoctorProfile(docUser._id, 'REG-NOTE-01');

      const patUser = await createUser('patient', 'pat1@test.com', 'Aarav Sharma');
      const patient = await Patient.create({
        userId: patUser._id,
        name: 'Aarav Sharma',
        phone: '+919820011226',
        patientCode: 'PAT-NOTE-01',
      });

      // Valid appointment
      const apt = await Appointment.create({
        appointmentCode: 'APT-NOTE-01',
        patientId: patient._id,
        doctorId: doctor._id,
        start: new Date('2026-11-20T10:00:00Z'),
        end: new Date('2026-11-20T10:15:00Z'),
        status: 'completed',
        tokenNumber: 1,
        queueDate: '2026-11-20',
        fee: 800,
        paymentStatus: 'pay_at_clinic',
        source: 'website',
      });

      const docToken = signAccess({ userId: docUser._id.toString(), role: 'doctor' });

      const res = await request(app)
        .post('/api/v1/notes')
        .set('Authorization', `Bearer ${docToken}`)
        .send({
          patientId: patient._id.toString(),
          appointmentId: apt._id.toString(),
          body: 'ECG shows sinus rhythm. Mild fatigue reported.',
          visibility: 'clinical',
          isDraft: true,
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.note.visibility).toBe('clinical');
      expect(res.body.data.note.body).toContain('ECG shows sinus rhythm');

      // Verify audit log for clinical note creation
      const audit = await AuditLog.findOne({ action: 'NOTE_CREATED', actorId: docUser._id });
      expect(audit).toBeDefined();
    });

    it('rejects doctor creating a note for a patient without an appointment (403 FORBIDDEN)', async () => {
      const docUser = await createUser('doctor', 'dr2@test.com', 'Dr. No Appointment');
      await createDoctorProfile(docUser._id, 'REG-NOTE-02');

      const patUser = await createUser('patient', 'pat2@test.com', 'Unknown Patient');
      const patient = await Patient.create({
        userId: patUser._id,
        name: 'Unknown Patient',
        phone: '+919820011227',
        patientCode: 'PAT-NOTE-02',
      });

      const docToken = signAccess({ userId: docUser._id.toString(), role: 'doctor' });

      const res = await request(app)
        .post('/api/v1/notes')
        .set('Authorization', `Bearer ${docToken}`)
        .send({
          patientId: patient._id.toString(),
          body: 'Attempting to write note without appointment.',
          visibility: 'clinical',
        });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('staff and admin can only create internal notes, rejecting clinical/shared with 403', async () => {
      const staffUser = await createUser('staff', 'staff@test.com');
      const staffToken = signAccess({ userId: staffUser._id.toString(), role: 'staff' });

      const patient = await Patient.create({
        name: 'Patient Note Test',
        phone: '+919820011228',
        patientCode: 'PAT-NOTE-03',
      });

      // Staff trying clinical -> 403
      const resClinical = await request(app)
        .post('/api/v1/notes')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          patientId: patient._id.toString(),
          body: 'Staff clinical attempt',
          visibility: 'clinical',
        });
      expect(resClinical.status).toBe(403);

      // Staff creating internal -> 201
      const resInternal = await request(app)
        .post('/api/v1/notes')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          patientId: patient._id.toString(),
          body: 'Patient confirmed insurance documents submitted.',
          visibility: 'internal',
        });
      expect(resInternal.status).toBe(201);
      expect(resInternal.body.data.note.visibility).toBe('internal');
    });
  });

  describe('Note Visibility Rules (GET /api/v1/notes and /:id)', () => {
    it('clinical notes are visible ONLY to the author doctor, never to patient, another doctor, staff, or admin', async () => {
      const docAuthorUser = await createUser('doctor', 'dr.author@test.com', 'Dr. Author');
      const docAuthor = await createDoctorProfile(docAuthorUser._id, 'REG-AUTHOR-01');

      const docOtherUser = await createUser('doctor', 'dr.other@test.com', 'Dr. Other');
      const docOther = await createDoctorProfile(docOtherUser._id, 'REG-OTHER-01');

      const staffUser = await createUser('staff', 'staff.vis@test.com');
      const adminUser = await createUser('admin', 'admin.vis@test.com');

      const patUser = await createUser('patient', 'patient.vis@test.com');
      const patient = await Patient.create({
        userId: patUser._id,
        name: 'Patient Vis',
        phone: '+919820011229',
        patientCode: 'PAT-NOTE-04',
      });

      // Both doctors have appointments with this patient
      await Appointment.create({
        appointmentCode: 'APT-VIS-01',
        patientId: patient._id,
        doctorId: docAuthor._id,
        start: new Date('2026-11-20T10:00:00Z'),
        end: new Date('2026-11-20T10:15:00Z'),
        status: 'completed',
        tokenNumber: 1,
        queueDate: '2026-11-20',
        fee: 800,
        paymentStatus: 'pay_at_clinic',
        source: 'website',
      });

      await Appointment.create({
        appointmentCode: 'APT-VIS-02',
        patientId: patient._id,
        doctorId: docOther._id,
        start: new Date('2026-11-20T11:00:00Z'),
        end: new Date('2026-11-20T11:15:00Z'),
        status: 'completed',
        tokenNumber: 2,
        queueDate: '2026-11-20',
        fee: 800,
        paymentStatus: 'pay_at_clinic',
        source: 'website',
      });

      // Clinical note created by author
      const note = await Note.create({
        patientId: patient._id,
        authorId: docAuthorUser._id,
        doctorId: docAuthor._id,
        body: 'CONFIDENTIAL: Suspected differential diagnosis to be investigated privately.',
        visibility: 'clinical',
        isDraft: false,
        finalisedAt: new Date(),
      });

      const authorToken = signAccess({ userId: docAuthorUser._id.toString(), role: 'doctor' });
      const otherDoctorToken = signAccess({ userId: docOtherUser._id.toString(), role: 'doctor' });
      const staffToken = signAccess({ userId: staffUser._id.toString(), role: 'staff' });
      const adminToken = signAccess({ userId: adminUser._id.toString(), role: 'admin' });
      const patientToken = signAccess({ userId: patUser._id.toString(), role: 'patient' });

      // Author doctor can read -> 200
      const resAuthor = await request(app)
        .get(`/api/v1/notes/${note._id}`)
        .set('Authorization', `Bearer ${authorToken}`);
      expect(resAuthor.status).toBe(200);
      expect(resAuthor.body.data.note.body).toContain('CONFIDENTIAL');

      // Patient -> 404
      const resPatient = await request(app)
        .get(`/api/v1/notes/${note._id}`)
        .set('Authorization', `Bearer ${patientToken}`);
      expect(resPatient.status).toBe(404);

      // Other doctor -> 404
      const resOtherDoctor = await request(app)
        .get(`/api/v1/notes/${note._id}`)
        .set('Authorization', `Bearer ${otherDoctorToken}`);
      expect(resOtherDoctor.status).toBe(404);

      // Staff -> 404
      const resStaff = await request(app)
        .get(`/api/v1/notes/${note._id}`)
        .set('Authorization', `Bearer ${staffToken}`);
      expect(resStaff.status).toBe(404);

      // Admin -> 404
      const resAdmin = await request(app)
        .get(`/api/v1/notes/${note._id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(resAdmin.status).toBe(404);
    });

    it('shared note: patient can see once finalised, but gets 404 while it is a draft; accessible via /notes/mine', async () => {
      const docUser = await createUser('doctor', 'dr.shared@test.com');
      const doctor = await createDoctorProfile(docUser._id, 'REG-SHARED-01');

      const patUser = await createUser('patient', 'pat.shared@test.com');
      const patient = await Patient.create({
        userId: patUser._id,
        name: 'Shared Patient',
        phone: '+919820011230',
        patientCode: 'PAT-NOTE-05',
      });

      const note = await Note.create({
        patientId: patient._id,
        authorId: docUser._id,
        doctorId: doctor._id,
        body: 'Draft prescription advice',
        visibility: 'shared',
        isDraft: true,
      });

      const patientToken = signAccess({ userId: patUser._id.toString(), role: 'patient' });
      const doctorToken = signAccess({ userId: docUser._id.toString(), role: 'doctor' });

      // Patient gets 404 on draft shared note
      const resDraft = await request(app)
        .get(`/api/v1/notes/${note._id}`)
        .set('Authorization', `Bearer ${patientToken}`);
      expect(resDraft.status).toBe(404);

      // Doctor finalises note
      const resFinalise = await request(app)
        .post(`/api/v1/notes/${note._id}/finalise`)
        .set('Authorization', `Bearer ${doctorToken}`);
      expect(resFinalise.status).toBe(200);
      expect(resFinalise.body.data.note.isDraft).toBe(false);

      // Now patient can read via /notes/:id
      const resFinal = await request(app)
        .get(`/api/v1/notes/${note._id}`)
        .set('Authorization', `Bearer ${patientToken}`);
      expect(resFinal.status).toBe(200);
      expect(resFinal.body.data.note.body).toBe('Draft prescription advice');

      // Patient can also access via GET /api/v1/notes/mine
      const resMine = await request(app)
        .get('/api/v1/notes/mine')
        .set('Authorization', `Bearer ${patientToken}`);
      expect(resMine.status).toBe(200);
      expect(resMine.body.data.notes).toHaveLength(1);

      // Verify activity was created on patient without body text
      const activity = await Activity.findOne({ entityType: 'Patient', entityId: patient._id.toString() });
      expect(activity).toBeDefined();
      expect(activity?.meta?.visibility).toBe('shared');
      expect((activity as any)?.body).toBeUndefined();
    });
  });

  describe('PATCH, Finalise, Amends & DELETE Rules', () => {
    it('finalised notes cannot be edited; amendments must use amends reference', async () => {
      const docUser = await createUser('doctor', 'dr.amends@test.com');
      const doctor = await createDoctorProfile(docUser._id, 'REG-AMENDS-01');

      const patUser = await createUser('patient', 'pat.amends@test.com');
      const patient = await Patient.create({
        userId: patUser._id,
        name: 'Amends Patient',
        phone: '+919820011231',
        patientCode: 'PAT-NOTE-06',
      });

      await Appointment.create({
        appointmentCode: 'APT-AMENDS-01',
        patientId: patient._id,
        doctorId: doctor._id,
        start: new Date('2026-11-20T10:00:00Z'),
        end: new Date('2026-11-20T10:15:00Z'),
        status: 'completed',
        tokenNumber: 1,
        queueDate: '2026-11-20',
        fee: 800,
        paymentStatus: 'pay_at_clinic',
        source: 'website',
      });

      const doctorToken = signAccess({ userId: docUser._id.toString(), role: 'doctor' });

      // Create draft note
      const note = await Note.create({
        patientId: patient._id,
        authorId: docUser._id,
        doctorId: doctor._id,
        body: 'Initial consultation observation.',
        visibility: 'clinical',
        isDraft: true,
      });

      // Doctor can update draft
      const resEditDraft = await request(app)
        .patch(`/api/v1/notes/${note._id}`)
        .set('Authorization', `Bearer ${doctorToken}`)
        .send({ body: 'Updated consultation observation.' });
      expect(resEditDraft.status).toBe(200);
      expect(resEditDraft.body.data.note.body).toBe('Updated consultation observation.');

      // Finalise note
      const resFin = await request(app)
        .post(`/api/v1/notes/${note._id}/finalise`)
        .set('Authorization', `Bearer ${doctorToken}`);
      expect(resFin.status).toBe(200);

      // Attempt to edit finalised note -> 400 Bad Request
      const resEditFinal = await request(app)
        .patch(`/api/v1/notes/${note._id}`)
        .set('Authorization', `Bearer ${doctorToken}`)
        .send({ body: 'Illegal edit on finalised note' });
      expect(resEditFinal.status).toBe(400);

      // Attempt to delete finalised note -> 400 Bad Request
      const resDelFinal = await request(app)
        .delete(`/api/v1/notes/${note._id}`)
        .set('Authorization', `Bearer ${doctorToken}`);
      expect(resDelFinal.status).toBe(400);

      // Create correction note pointing to original via amends field
      const resAmends = await request(app)
        .post('/api/v1/notes')
        .set('Authorization', `Bearer ${doctorToken}`)
        .send({
          patientId: patient._id.toString(),
          body: 'Correction: Dosage updated to 20mg twice daily.',
          visibility: 'clinical',
          amends: note._id.toString(),
        });
      expect(resAmends.status).toBe(201);
      expect(resAmends.body.data.note.amends).toBe(note._id.toString());
    });

    it('staff can delete internal administrative notes; patients cannot', async () => {
      const staffUser = await createUser('staff', 'staff.delete.note@test.com', 'Staff Member');
      const staffToken = signAccess({ userId: staffUser._id.toString(), role: 'staff' });

      const patUser = await createUser('patient', 'pat.internal.del@test.com', 'Patient Test');
      const patToken = signAccess({ userId: patUser._id.toString(), role: 'patient' });
      const patient = await Patient.create({
        userId: patUser._id,
        name: 'Patient Test',
        phone: '+919820011232',
        patientCode: 'PAT-NOTE-07',
      });

      // Staff creates internal note
      const resCreate = await request(app)
        .post('/api/v1/notes')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          patientId: patient._id.toString(),
          body: 'Patient requested an appointment callback after 4pm.',
          visibility: 'internal',
        });
      expect(resCreate.status).toBe(201);
      const noteId = resCreate.body.data.note._id;

      // Patient attempts to delete -> 404 (patients cannot access or delete internal notes)
      const resPatDel = await request(app)
        .delete(`/api/v1/notes/${noteId}`)
        .set('Authorization', `Bearer ${patToken}`);
      expect(resPatDel.status).toBe(404);

      // Staff successfully deletes internal note
      const resStaffDel = await request(app)
        .delete(`/api/v1/notes/${noteId}`)
        .set('Authorization', `Bearer ${staffToken}`);
      expect(resStaffDel.status).toBe(200);

      // Verify soft delete
      const deletedNote = await Note.findById(noteId);
      expect(deletedNote?.isDeleted).toBe(true);
    });
  });

  describe('GET /api/v1/notes?author=me (Doctor Authored Notes Across Patients)', () => {
    it('returns 403 FORBIDDEN for non-doctor roles', async () => {
      const staffUser = await createUser('staff', 'staff.authorme@test.com', 'Staff User');
      const staffToken = signAccess({ userId: staffUser._id.toString(), role: 'staff' });
      const patUser = await createUser('patient', 'pat.authorme@test.com', 'Pat User');
      const patToken = signAccess({ userId: patUser._id.toString(), role: 'patient' });
      const adminUser = await createUser('admin', 'admin.authorme@test.com', 'Admin User');
      const adminToken = signAccess({ userId: adminUser._id.toString(), role: 'admin' });

      const resStaff = await request(app).get('/api/v1/notes?author=me').set('Authorization', `Bearer ${staffToken}`);
      expect(resStaff.status).toBe(403);
      expect(resStaff.body.error.code).toBe('FORBIDDEN');

      const resPat = await request(app).get('/api/v1/notes?author=me').set('Authorization', `Bearer ${patToken}`);
      expect(resPat.status).toBe(403);
      expect(resPat.body.error.code).toBe('FORBIDDEN');

      const resAdmin = await request(app).get('/api/v1/notes?author=me').set('Authorization', `Bearer ${adminToken}`);
      expect(resAdmin.status).toBe(403);
      expect(resAdmin.body.error.code).toBe('FORBIDDEN');
    });

    it('doctor lists own authored notes across patients with status, visibility, and date filters', async () => {
      const docUser = await createUser('doctor', 'dr.authorme@test.com', 'Dr. Tapas');
      await createDoctorProfile(docUser._id, 'MMC-AUTH-01');
      const docToken = signAccess({ userId: docUser._id.toString(), role: 'doctor' });

      const pat1 = await Patient.create({
        name: 'Patient One',
        phone: '+919820011241',
        patientCode: 'PAT-AM-01',
      });
      const pat2 = await Patient.create({
        name: 'Patient Two',
        phone: '+919820011242',
        patientCode: 'PAT-AM-02',
      });

      // Note 1: clinical draft for patient 1
      const note1 = await Note.create({
        patientId: pat1._id,
        authorId: docUser._id,
        body: 'Clinical draft examination findings',
        visibility: 'clinical',
        isDraft: true,
      });

      // Note 2: shared finalised for patient 2
      const note2 = await Note.create({
        patientId: pat2._id,
        authorId: docUser._id,
        body: 'Shared advice: Drink 2L water daily and walk 30 mins.',
        visibility: 'shared',
        isDraft: false,
        finalisedAt: new Date(),
      });

      // Note 3: internal note created by staff for patient 1 (should NOT be returned)
      const staffUser = await createUser('staff', 'staff.other@test.com', 'Staff Other');
      await Note.create({
        patientId: pat1._id,
        authorId: staffUser._id,
        body: 'Staff coordination note',
        visibility: 'internal',
        isDraft: false,
      });

      // Clear previous audit logs
      await AuditLog.deleteMany({});

      // 1. Fetch all doctor authored notes
      const resAll = await request(app)
        .get('/api/v1/notes?author=me')
        .set('Authorization', `Bearer ${docToken}`);
      expect(resAll.status).toBe(200);
      expect(resAll.body.data.notes).toHaveLength(2);
      expect(resAll.body.data.pagination.total).toBe(2);

      // Verify exactly ONE audit log entry created with sensitive count (2) and NO note text
      const auditLogs = await AuditLog.find({ action: 'NOTES_LIST_READ' });
      expect(auditLogs).toHaveLength(1);
      expect(auditLogs[0].meta.count).toBe(2);
      expect(JSON.stringify(auditLogs[0])).not.toContain('Clinical draft examination findings');
      expect(JSON.stringify(auditLogs[0])).not.toContain('Shared advice');

      // 2. Filter by status=draft
      const resDraft = await request(app)
        .get('/api/v1/notes?author=me&status=draft')
        .set('Authorization', `Bearer ${docToken}`);
      expect(resDraft.status).toBe(200);
      expect(resDraft.body.data.notes).toHaveLength(1);
      expect(resDraft.body.data.notes[0]._id).toBe(note1._id.toString());

      // 3. Filter by status=finalised
      const resFinal = await request(app)
        .get('/api/v1/notes?author=me&status=finalised')
        .set('Authorization', `Bearer ${docToken}`);
      expect(resFinal.status).toBe(200);
      expect(resFinal.body.data.notes).toHaveLength(1);
      expect(resFinal.body.data.notes[0]._id).toBe(note2._id.toString());

      // 4. Filter by patientId
      const resPat1 = await request(app)
        .get(`/api/v1/notes?author=me&patientId=${pat1._id}`)
        .set('Authorization', `Bearer ${docToken}`);
      expect(resPat1.status).toBe(200);
      expect(resPat1.body.data.notes).toHaveLength(1);
      expect(resPat1.body.data.notes[0].patientId.name).toBe('Patient One');

      // 5. Filter by visibility=clinical
      const resClin = await request(app)
        .get('/api/v1/notes?author=me&visibility=clinical')
        .set('Authorization', `Bearer ${docToken}`);
      expect(resClin.status).toBe(200);
      expect(resClin.body.data.notes).toHaveLength(1);
      expect(resClin.body.data.notes[0].visibility).toBe('clinical');
    });
  });
});
