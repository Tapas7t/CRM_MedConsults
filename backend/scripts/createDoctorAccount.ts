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
import { hashPassword } from '../src/utils/password.js';

const standardWeeklyAvailability = [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
  dayOfWeek,
  slots: [
    { start: '09:00', end: '13:00' },
    { start: '16:00', end: '20:00' },
  ],
}));

async function main() {
  console.log('Connecting to database:', env.MONGODB_URI.replace(/\/\/.*@/, '//<credentials>@'));
  await mongoose.connect(env.MONGODB_URI);

  const email = 'dr1@gmail.com';
  const password = 'Tapas@123';
  const passwordHash = await hashPassword(password);

  // Remove legacy seed duplicate if present
  const oldSeedUser = await UserModel.findOne({ email: 'dr1@medconsults.example' });
  if (oldSeedUser) {
    await Doctor.deleteMany({ userId: oldSeedUser._id });
    await UserModel.deleteOne({ _id: oldSeedUser._id });
    console.log('Removed duplicate dr1@medconsults.example from database');
  }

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
    console.log(`Created User for ${email} with ID: ${user._id}`);
  } else {
    user.name = 'Dr. Tapas';
    user.passwordHash = passwordHash;
    user.role = 'doctor';
    user.status = 'active';
    user.emailVerified = true;
    user.isDeleted = false;
    await user.save();
    console.log(`Updated User for ${email} with ID: ${user._id}`);
  }

  let doctor = await Doctor.findOne({ userId: user._id });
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
    console.log(`Created Doctor profile with ID: ${doctor._id}`);
  } else {
    doctor.approvalStatus = 'approved';
    doctor.isOnline = true;
    doctor.specialty = 'Cardiology';
    doctor.registrationNo = doctor.registrationNo || 'MMC-DEMO-2010-001';
    doctor.weeklyAvailability = standardWeeklyAvailability;
    await doctor.save();
    console.log(`Updated Doctor profile with ID: ${doctor._id}`);
  }

  console.log('\nDoctor Account Ready:');
  console.log(`Email:    ${email}`);
  console.log(`Password: ${password}`);
  console.log(`Role:     doctor`);
  console.log(`Status:   active / approved`);

  await mongoose.disconnect();
}

main().catch((err) => {
  console.error('Failed to create doctor account:', err);
  process.exit(1);
});
