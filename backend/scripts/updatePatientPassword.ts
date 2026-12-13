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
import { hashPassword } from '../src/utils/password.js';

async function main() {
  await mongoose.connect(env.MONGODB_URI);
  const user = await UserModel.findOne({ email: 'patient@medconsults.example' });
  if (user) {
    user.passwordHash = await hashPassword('Tapas@123');
    user.emailVerified = true;
    user.status = 'active';
    await user.save();
    console.log('✅ Updated patient@medconsults.example password to Tapas@123');
  } else {
    console.log('⚠️ patient@medconsults.example not found');
  }
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
