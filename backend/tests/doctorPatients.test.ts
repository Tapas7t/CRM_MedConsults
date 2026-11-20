import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { connectTestDB, disconnectTestDB, clearTestDB } from './testHelper.js';
import { UserModel } from '../src/modules/user/user.model.js';
import { Doctor } from '../src/modules/doctor/doctor.model.js';
import { Patient } from '../src/modules/patient/patient.model.js';
import { Appointment } from '../src/modules/appointment/appointment.model.js';
import { Note } from '../src/modules/note/note.model.js';
import { signAccess } from '../src/utils/jwt.js';
import { hashPassword } from '../src/utils/password.js';

describe('Doctor Patients List Integration Tests (GET /api/v1/doctors/me/patients)', () => {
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
      phone: '+919820011244',
      passwordHash,
      role,
      status: 'active',
      emailVerified: true,
      failedLogins: 0,
      refreshTokenHashes: [],
    });
  }

  it('enforces doctor role authentication; rejects unauthenticated with 401 and other roles with 403', async () => {
    const staff = await createUser('staff', 'staff.patlist@test.com');
    const admin = await createUser('admin', 'admin.patlist@test.com');
    const patientUser = await createUser('patient', 'pat.patlist@test.com');

    const staffToken = signAccess({ userId: staff._id.toString(), role: 'staff' });
    const adminToken = signAccess({ userId: admin._id.toString(), role: 'admin' });
    const patientToken = signAccess({ userId: patientUser._id.toString(), role: 'patient' });

    // 401
    const res401 = await request(app).get('/api/v1/doctors/me/patients');
    expect(res401.status).toBe(401);

    // 403
    const resStaff = await request(app)
      .get('/api/v1/doctors/me/patients')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(resStaff.status).toBe(403);

    const resAdmin = await request(app)
      .get('/api/v1/doctors/me/patients')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(resAdmin.status).toBe(403);

    const resPatient = await request(app)
      .get('/api/v1/doctors/me/patients')
      .set('Authorization', `Bearer ${patientToken}`);
    expect(resPatient.status).toBe(403);
  });

  it('returns patients with appointments for this doctor, stats (visitCount, lastVisitDate, nextAppointmentDate), search q, and strictly NO clinical notes', async () => {
    const docUser = await createUser('doctor', 'dr.patlist@test.com', 'Dr. Cardiologist');
    const doctor = await Doctor.create({
      userId: docUser._id,
      specialty: 'Cardiology',
      qualifications: ['MBBS', 'MD'],
      registrationNo: 'REG-PATLIST-01',
      experienceYears: 12,
      languages: ['English'],
      consultationFee: 1000,
      clinicRoom: 'Room 301',
      slotMinutes: 15,
      approvalStatus: 'approved',
      weeklyAvailability: [],
    });

    const otherDocUser = await createUser('doctor', 'dr.otherpatlist@test.com');
    const otherDoctor = await Doctor.create({
      userId: otherDocUser._id,
      specialty: 'Dermatology',
      qualifications: ['MBBS'],
      registrationNo: 'REG-PATLIST-02',
      experienceYears: 5,
      languages: ['English'],
      consultationFee: 500,
      clinicRoom: 'Room 302',
      slotMinutes: 15,
      approvalStatus: 'approved',
      weeklyAvailability: [],
    });

    // Patient 1: Assigned to doctor with 2 completed visits and 1 upcoming appointment
    const pat1 = await Patient.create({
      name: 'Rohan Mehra',
      phone: '+919820011991',
      email: 'rohan.mehra@example.com',
      gender: 'male',
      patientCode: 'PAT-ROHAN-01',
    });

    // Patient 2: Assigned to doctor with 1 completed visit, no upcoming
    const pat2 = await Patient.create({
      name: 'Sunita Patil',
      phone: '+919820011992',
      email: 'sunita.patil@example.com',
      gender: 'female',
      patientCode: 'PAT-SUNITA-02',
    });

    // Patient 3: Only has appointment with OTHER doctor, should NOT appear
    const pat3 = await Patient.create({
      name: 'Other Doctor Patient',
      phone: '+919820011993',
      patientCode: 'PAT-OTHER-03',
    });

    // Completed visit 1 for pat1
    const pastDate1 = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000);
    await Appointment.create({
      appointmentCode: 'APT-ROHAN-01',
      patientId: pat1._id,
      doctorId: doctor._id,
      start: pastDate1,
      end: new Date(pastDate1.getTime() + 15 * 60 * 1000),
      status: 'completed',
      tokenNumber: 1,
      queueDate: '2026-11-10',
      fee: 1000,
      paymentStatus: 'pay_at_clinic',
      source: 'website',
    });

    // Completed visit 2 for pat1 (more recent)
    const pastDate2 = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
    await Appointment.create({
      appointmentCode: 'APT-ROHAN-02',
      patientId: pat1._id,
      doctorId: doctor._id,
      start: pastDate2,
      end: new Date(pastDate2.getTime() + 15 * 60 * 1000),
      status: 'completed',
      tokenNumber: 2,
      queueDate: '2026-11-17',
      fee: 1000,
      paymentStatus: 'pay_at_clinic',
      source: 'website',
    });

    // Upcoming appointment for pat1
    const futureDate = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);
    await Appointment.create({
      appointmentCode: 'APT-ROHAN-03',
      patientId: pat1._id,
      doctorId: doctor._id,
      start: futureDate,
      end: new Date(futureDate.getTime() + 15 * 60 * 1000),
      status: 'booked',
      tokenNumber: 1,
      queueDate: '2026-11-25',
      fee: 1000,
      paymentStatus: 'pay_at_clinic',
      source: 'website',
    });

    // Completed visit for pat2
    const pat2Visit = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    await Appointment.create({
      appointmentCode: 'APT-SUNITA-01',
      patientId: pat2._id,
      doctorId: doctor._id,
      start: pat2Visit,
      end: new Date(pat2Visit.getTime() + 15 * 60 * 1000),
      status: 'completed',
      tokenNumber: 1,
      queueDate: '2026-11-13',
      fee: 1000,
      paymentStatus: 'pay_at_clinic',
      source: 'website',
    });

    // Appointment for pat3 with other doctor
    await Appointment.create({
      appointmentCode: 'APT-OTHER-01',
      patientId: pat3._id,
      doctorId: otherDoctor._id,
      start: new Date(),
      end: new Date(Date.now() + 15 * 60 * 1000),
      status: 'completed',
      tokenNumber: 1,
      queueDate: '2026-11-20',
      fee: 500,
      paymentStatus: 'pay_at_clinic',
      source: 'website',
    });

    // Create a clinical note for pat1 (must NEVER appear in /doctors/me/patients)
    await Note.create({
      patientId: pat1._id,
      authorId: docUser._id,
      doctorId: doctor._id,
      body: 'TOP SECRET CLINICAL DIAGNOSIS',
      visibility: 'clinical',
      isDraft: false,
      finalisedAt: new Date(),
    });

    const docToken = signAccess({ userId: docUser._id.toString(), role: 'doctor' });

    // Request patients list
    const res = await request(app)
      .get('/api/v1/doctors/me/patients')
      .set('Authorization', `Bearer ${docToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.patients).toHaveLength(2);

    const rohan = res.body.data.patients.find((p: any) => p.name === 'Rohan Mehra');
    const sunita = res.body.data.patients.find((p: any) => p.name === 'Sunita Patil');

    expect(rohan).toBeDefined();
    expect(rohan.visitCount).toBe(2);
    expect(new Date(rohan.lastVisitDate).toISOString()).toBe(pastDate2.toISOString());
    expect(new Date(rohan.nextAppointmentDate).toISOString()).toBe(futureDate.toISOString());

    expect(sunita).toBeDefined();
    expect(sunita.visitCount).toBe(1);
    expect(sunita.nextAppointmentDate).toBeNull();

    // Verify pat3 is NOT in response
    const other = res.body.data.patients.find((p: any) => p.name === 'Other Doctor Patient');
    expect(other).toBeUndefined();

    // STRICT CHECK: Verify clinical notes are not present in response
    const rawResponse = JSON.stringify(res.body);
    expect(rawResponse).not.toContain('TOP SECRET CLINICAL DIAGNOSIS');
    expect(rawResponse).not.toContain('notes');

    // Search query q
    const resSearch = await request(app)
      .get('/api/v1/doctors/me/patients?q=Sunita')
      .set('Authorization', `Bearer ${docToken}`);

    expect(resSearch.status).toBe(200);
    expect(resSearch.body.data.patients).toHaveLength(1);
    expect(resSearch.body.data.patients[0].name).toBe('Sunita Patil');
  });
});
