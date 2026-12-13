import dns from 'node:dns';

try {
  dns.setServers(['8.8.8.8', '8.8.4.4', '1.1.1.1']);
  if (dns.setDefaultResultOrder) {
    dns.setDefaultResultOrder('ipv4first');
  }
} catch {
  // Ignore
}

import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import { UserModel } from '../src/modules/user/user.model.js';
import { Doctor } from '../src/modules/doctor/doctor.model.js';
import { Appointment } from '../src/modules/appointment/appointment.model.js';
import { hashPassword } from '../src/utils/password.js';

async function main() {
  console.log('Connecting to database...');
  await mongoose.connect(env.MONGODB_URI);

  const email = 'dr1@gmail.com';
  const password = 'Tapas@123';
  const passwordHash = await hashPassword(password);

  // 1. Check for legacy seed account dr1@medconsults.example
  const oldSeedUser = await UserModel.findOne({ email: 'dr1@medconsults.example' });
  let oldDoctorId: mongoose.Types.ObjectId | undefined;
  if (oldSeedUser) {
    const oldDoc = await Doctor.findOne({ userId: oldSeedUser._id });
    if (oldDoc) {
      oldDoctorId = oldDoc._id as mongoose.Types.ObjectId;
      await Doctor.deleteOne({ _id: oldDoc._id });
    }
    await UserModel.deleteOne({ _id: oldSeedUser._id });
    console.log('✅ Removed duplicate dr1@medconsults.example and its doctor record');
  }

  // 2. Find or update dr1@gmail.com user
  let user = await UserModel.findOne({ email });
  if (!user) {
    user = await UserModel.create({
      name: 'Dr. Tapas',
      email,
      phone: '+919820100001',
      passwordHash,
      role: 'doctor',
      status: 'active',
      emailVerified: true,
      failedLogins: 0,
      refreshTokenHashes: [],
    });
    console.log(`✅ Created User for ${email} with name "Dr. Tapas" (ID: ${user._id})`);
  } else {
    user.name = 'Dr. Tapas';
    user.passwordHash = passwordHash;
    user.role = 'doctor';
    user.status = 'active';
    user.emailVerified = true;
    user.isDeleted = false;
    await user.save();
    console.log(`✅ Updated User for ${email} with name "Dr. Tapas" (ID: ${user._id})`);
  }

  // 3. Find or create doctor profile for dr1@gmail.com
  let doctor = await Doctor.findOne({ userId: user._id });
  const standardWeeklyAvailability = [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
    dayOfWeek,
    slots: [
      { start: '09:00', end: '13:00' },
      { start: '16:00', end: '20:00' },
    ],
  }));

  if (!doctor) {
    doctor = await Doctor.create({
      userId: user._id,
      specialty: 'Cardiology',
      qualifications: ['MBBS', 'MD (Medicine)', 'DM (Cardiology)'],
      registrationNo: 'MMC-DEMO-2010-001',
      experienceYears: 15,
      languages: ['English', 'Hindi', 'Marathi'],
      consultationFee: 1200,
      clinicRoom: 'Room 101',
      bio: 'Senior Cardiologist specializing in preventive cardiac interventions and hypertension.',
      approvalStatus: 'approved',
      isOnline: true,
      lastSeenAt: new Date(),
      slotMinutes: 15,
      weeklyAvailability: standardWeeklyAvailability,
      blockedDates: [],
    });
    console.log(`✅ Created Doctor Profile for Dr. Tapas (ID: ${doctor._id})`);
  } else {
    doctor.approvalStatus = 'approved';
    doctor.isOnline = true;
    doctor.lastSeenAt = new Date();
    doctor.clinicRoom = 'Room 101';
    doctor.consultationFee = 1200;
    doctor.weeklyAvailability = standardWeeklyAvailability;
    await doctor.save();
    console.log(`✅ Updated Doctor Profile for Dr. Tapas (ID: ${doctor._id})`);
  }

  // 4. Re-assign any appointments from oldDoctorId to Dr. Tapas
  if (oldDoctorId) {
    const reassigned = await Appointment.updateMany(
      { doctorId: oldDoctorId },
      { doctorId: doctor._id }
    );
    if (reassigned.modifiedCount > 0) {
      console.log(`✅ Reassigned ${reassigned.modifiedCount} appointments to Dr. Tapas`);
    }
  }

  console.log('🎉 Migration completed successfully!');
  await mongoose.disconnect();
  process.exit(0);
}

main().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
