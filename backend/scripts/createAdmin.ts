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
import { z } from 'zod';
import { env } from '../src/config/env.js';
import { passwordSchema } from '../src/modules/auth/auth.schemas.js';
import { UserModel } from '../src/modules/user/user.model.js';
import { hashPassword } from '../src/utils/password.js';

export interface CreateAdminOptions {
  force?: boolean;
}

const adminEmailSchema = z
  .string()
  .trim()
  .email('ADMIN_EMAIL must be a valid email address')
  .toLowerCase();

/**
 * Creates a verified, active admin user from ADMIN_EMAIL and ADMIN_PASSWORD environment variables.
 * Refuses to run if an admin already exists unless force is true.
 * Prints only the admin email to stdout.
 */
export async function createAdmin(options: CreateAdminOptions = {}): Promise<string> {
  const rawEmail = process.env.ADMIN_EMAIL;
  const rawPassword = process.env.ADMIN_PASSWORD;

  if (!rawEmail || !rawPassword) {
    throw new Error('ADMIN_EMAIL and ADMIN_PASSWORD environment variables are required.');
  }

  const emailResult = adminEmailSchema.safeParse(rawEmail);
  if (!emailResult.success) {
    throw new Error(emailResult.error.issues[0]?.message || 'Invalid ADMIN_EMAIL');
  }
  const email = emailResult.data;

  const passwordResult = passwordSchema.safeParse(rawPassword);
  if (!passwordResult.success) {
    throw new Error(passwordResult.error.issues[0]?.message || 'ADMIN_PASSWORD does not meet password requirements');
  }
  const password = passwordResult.data;

  const force = options.force ?? process.argv.includes('--force');

  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(env.MONGODB_URI);
  }

  const existingAdmin = await UserModel.findOne({ role: 'admin', isDeleted: false });
  if (existingAdmin && !force) {
    throw new Error('An admin user already exists. Pass --force to override.');
  }

  const passwordHash = await hashPassword(password);
  const existingUser = await UserModel.findOne({ email });

  if (existingUser) {
    if (!force) {
      throw new Error(`A user with email ${email} already exists. Pass --force to override.`);
    }
    existingUser.name = existingUser.name || 'Admin User';
    existingUser.passwordHash = passwordHash;
    existingUser.role = 'admin';
    existingUser.status = 'active';
    existingUser.emailVerified = true;
    existingUser.isDeleted = false;
    existingUser.deletedAt = undefined;
    existingUser.failedLogins = 0;
    existingUser.lockUntil = undefined;
    existingUser.refreshTokenHashes = [];
    await existingUser.save();
  } else {
    await UserModel.create({
      name: 'Admin User',
      email,
      passwordHash,
      role: 'admin',
      status: 'active',
      emailVerified: true,
      failedLogins: 0,
      refreshTokenHashes: [],
    });
  }

  console.log(email);
  return email;
}

if (process.argv[1]?.endsWith('createAdmin.ts') || process.argv[1]?.endsWith('createAdmin.js')) {
  createAdmin()
    .then(async () => {
      await mongoose.disconnect();
      process.exit(0);
    })
    .catch(async (err: Error) => {
      console.error(err.message);
      if (mongoose.connection.readyState !== 0) {
        await mongoose.disconnect();
      }
      process.exit(1);
    });
}
