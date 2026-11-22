import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { connectTestDB, disconnectTestDB, clearTestDB } from './testHelper.js';
import { UserModel } from '../src/modules/user/user.model.js';
import { Doctor } from '../src/modules/doctor/doctor.model.js';
import { Patient } from '../src/modules/patient/patient.model.js';
import { Lead } from '../src/modules/lead/lead.model.js';
import { Appointment } from '../src/modules/appointment/appointment.model.js';
import { Task } from '../src/modules/task/task.model.js';
import { Activity } from '../src/modules/activity/activity.model.js';
import { Notification } from '../src/modules/notification/notification.model.js';
import { signAccess } from '../src/utils/jwt.js';
import { hashPassword } from '../src/utils/password.js';

describe('Tasks Module Integration Tests', () => {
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
      phone: '+919820011232',
      passwordHash,
      role,
      status: 'active',
      emailVerified: true,
      failedLogins: 0,
      refreshTokenHashes: [],
    });
  }

  describe('POST /api/v1/tasks (Creation & Permissions)', () => {
    it('doctor can only assign tasks to themselves; assigning to others returns 403 FORBIDDEN', async () => {
      const docUser = await createUser('doctor', 'dr.task@test.com', 'Dr. Self');
      const doctor = await Doctor.create({
        userId: docUser._id,
        specialty: 'Neurology',
        qualifications: ['MBBS', 'DM'],
        registrationNo: 'REG-TASK-DOC-01',
        experienceYears: 8,
        languages: ['English'],
        consultationFee: 900,
        clinicRoom: 'Room 202',
        slotMinutes: 15,
        approvalStatus: 'approved',
        weeklyAvailability: [],
      });

      const staffUser = await createUser('staff', 'staff.task@test.com', 'Pooja');
      const patient = await Patient.create({
        name: 'Patient Task',
        phone: '+919820011233',
        patientCode: 'PAT-TASK-01',
      });

      await Appointment.create({
        appointmentCode: 'APT-TASK-01',
        patientId: patient._id,
        doctorId: doctor._id,
        start: new Date(),
        end: new Date(Date.now() + 15 * 60 * 1000),
        status: 'booked',
        tokenNumber: 1,
        queueDate: '2026-11-20',
        fee: 900,
        paymentStatus: 'pay_at_clinic',
        source: 'website',
      });

      const docToken = signAccess({ userId: docUser._id.toString(), role: 'doctor' });

      // Doctor attempting to assign to staff -> 403
      const resForbidden = await request(app)
        .post('/api/v1/tasks')
        .set('Authorization', `Bearer ${docToken}`)
        .send({
          title: 'Staff do this',
          assignedTo: staffUser._id.toString(),
          patientId: patient._id.toString(),
          dueDate: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
          priority: 'medium',
        });

      expect(resForbidden.status).toBe(403);
      expect(resForbidden.body.error.code).toBe('FORBIDDEN');

      // Doctor assigning to themselves -> 201
      const resOk = await request(app)
        .post('/api/v1/tasks')
        .set('Authorization', `Bearer ${docToken}`)
        .send({
          title: 'Review patient MRI scan',
          assignedTo: docUser._id.toString(),
          patientId: patient._id.toString(),
          dueDate: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
          priority: 'high',
        });

      expect(resOk.status).toBe(201);
      expect(resOk.body.data.task.title).toBe('Review patient MRI scan');
      expect(resOk.body.data.task.assignedTo).toBe(docUser._id.toString());
    });

    it('staff can assign task to doctor or staff, creating activity and notification', async () => {
      const staffUser = await createUser('staff', 'staff.assign@test.com', 'Staff Member');
      const docUser = await createUser('doctor', 'dr.assigned@test.com', 'Dr. Assignee');
      const lead = await Lead.create({
        name: 'Lead Enquiry',
        phone: '+919820011234',
        stage: 'contacted',
      });

      const staffToken = signAccess({ userId: staffUser._id.toString(), role: 'staff' });

      const res = await request(app)
        .post('/api/v1/tasks')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          title: 'Call back prospective patient',
          assignedTo: docUser._id.toString(),
          leadId: lead._id.toString(),
          dueDate: new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString(),
          priority: 'high',
        });

      if (res.status !== 201) {
        console.log('CREATE TASK ERROR BODY:', JSON.stringify(res.body));
      }
      expect(res.status).toBe(201);

      // Verify activity on lead
      const activity = await Activity.findOne({ entityType: 'Lead', entityId: lead._id.toString() });
      expect(activity).toBeDefined();
      expect(activity?.type).toBe('TASK_CREATED');

      // Verify notification sent to doctor (wait briefly for async notify)
      await new Promise((r) => setTimeout(r, 50));
      const notification = await Notification.findOne({ userId: docUser._id, type: 'task_assigned' });
      expect(notification).toBeDefined();
      expect(notification?.title).toBe('New Task Assigned');
    });

    it('allows staff to create general task without patientId, leadId, or assignedTo (defaults to caller)', async () => {
      const staffUser = await createUser('staff', 'staff.general@test.com', 'General Staff');
      const staffToken = signAccess({ userId: staffUser._id.toString(), role: 'staff' });

      const res = await request(app)
        .post('/api/v1/tasks')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          title: 'Order reception supplies',
          description: 'Restock prescription pads',
          dueDate: '2026-11-25',
          priority: 'low',
        });

      expect(res.status).toBe(201);
      expect(res.body.data.task.title).toBe('Order reception supplies');
      expect(res.body.data.task.assignedTo).toBe(staffUser._id.toString());
    });
  });

  describe('GET /api/v1/tasks (Tab Scoping & Overdue Kolkata Logic)', () => {
    it('correctly categorizes tasks into today, upcoming, overdue, and completed tabs around Kolkata midnight', async () => {
      const staffUser = await createUser('staff', 'staff.tabs@test.com');
      const staffToken = signAccess({ userId: staffUser._id.toString(), role: 'staff' });

      const now = new Date();
      const kolkataDateStr = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(now);

      const todayStartUtc = new Date(`${kolkataDateStr}T00:00:00+05:30`);
      const todayMiddayUtc = new Date(`${kolkataDateStr}T14:00:00+05:30`);
      const overdueDateUtc = new Date(todayStartUtc.getTime() - 12 * 60 * 60 * 1000); // Yesterday night
      const upcomingDateUtc = new Date(todayStartUtc.getTime() + 36 * 60 * 60 * 1000); // Tomorrow midday

      // 1. Overdue task
      const overdueTask = await Task.create({
        title: 'Overdue Task Item',
        assignedTo: staffUser._id,
        createdBy: staffUser._id,
        dueDate: overdueDateUtc,
        status: 'open',
        priority: 'high',
      });

      // 2. Today task
      const todayTask = await Task.create({
        title: 'Today Task Item',
        assignedTo: staffUser._id,
        createdBy: staffUser._id,
        dueDate: todayMiddayUtc,
        status: 'open',
        priority: 'medium',
      });

      // 3. Upcoming task
      const upcomingTask = await Task.create({
        title: 'Upcoming Task Item',
        assignedTo: staffUser._id,
        createdBy: staffUser._id,
        dueDate: upcomingDateUtc,
        status: 'open',
        priority: 'low',
      });

      // 4. Completed task
      const completedTask = await Task.create({
        title: 'Completed Task Item',
        assignedTo: staffUser._id,
        createdBy: staffUser._id,
        dueDate: overdueDateUtc,
        status: 'completed',
        completedAt: now,
        priority: 'low',
      });

      // Query tab=today
      const resToday = await request(app)
        .get('/api/v1/tasks?tab=today')
        .set('Authorization', `Bearer ${staffToken}`);
      expect(resToday.status).toBe(200);
      expect(resToday.body.data.tasks).toHaveLength(1);
      expect(resToday.body.data.tasks[0]._id).toBe(todayTask._id.toString());

      // Query tab=overdue
      const resOverdue = await request(app)
        .get('/api/v1/tasks?tab=overdue')
        .set('Authorization', `Bearer ${staffToken}`);
      expect(resOverdue.status).toBe(200);
      expect(resOverdue.body.data.tasks).toHaveLength(1);
      expect(resOverdue.body.data.tasks[0]._id).toBe(overdueTask._id.toString());

      // Query tab=upcoming
      const resUpcoming = await request(app)
        .get('/api/v1/tasks?tab=upcoming')
        .set('Authorization', `Bearer ${staffToken}`);
      expect(resUpcoming.status).toBe(200);
      expect(resUpcoming.body.data.tasks).toHaveLength(1);
      expect(resUpcoming.body.data.tasks[0]._id).toBe(upcomingTask._id.toString());

      // Query tab=completed
      const resCompleted = await request(app)
        .get('/api/v1/tasks?tab=completed')
        .set('Authorization', `Bearer ${staffToken}`);
      expect(resCompleted.status).toBe(200);
      expect(resCompleted.body.data.tasks).toHaveLength(1);
      expect(resCompleted.body.data.tasks[0]._id).toBe(completedTask._id.toString());
    });
  });

  describe('Task State Transitions & Soft Delete', () => {
    it('completing and reopening task updates status and writes activities', async () => {
      const staff = await createUser('staff', 'staff.actions@test.com');
      const staffToken = signAccess({ userId: staff._id.toString(), role: 'staff' });
      const patient = await Patient.create({
        name: 'Patient Actions',
        phone: '+919820011235',
        patientCode: 'PAT-TASK-02',
      });

      const task = await Task.create({
        title: 'Send discharge summary',
        assignedTo: staff._id,
        createdBy: staff._id,
        patientId: patient._id,
        dueDate: new Date(),
        status: 'open',
        priority: 'high',
      });

      // Complete
      const resComplete = await request(app)
        .post(`/api/v1/tasks/${task._id}/complete`)
        .set('Authorization', `Bearer ${staffToken}`);
      expect(resComplete.status).toBe(200);
      expect(resComplete.body.data.task.status).toBe('completed');
      expect(resComplete.body.data.task.completedAt).toBeDefined();

      let act = await Activity.findOne({ entityType: 'Patient', entityId: patient._id.toString(), type: 'TASK_COMPLETED' });
      expect(act).toBeDefined();

      // Reopen
      const resReopen = await request(app)
        .post(`/api/v1/tasks/${task._id}/reopen`)
        .set('Authorization', `Bearer ${staffToken}`);
      expect(resReopen.status).toBe(200);
      expect(resReopen.body.data.task.status).toBe('open');

      act = await Activity.findOne({ entityType: 'Patient', entityId: patient._id.toString(), type: 'TASK_REOPENED' });
      expect(act).toBeDefined();

      // Soft delete
      const resDel = await request(app)
        .delete(`/api/v1/tasks/${task._id}`)
        .set('Authorization', `Bearer ${staffToken}`);
      expect(resDel.status).toBe(200);

      const deletedDoc = await Task.findById(task._id);
      expect(deletedDoc?.isDeleted).toBe(true);
    });
  });
});
