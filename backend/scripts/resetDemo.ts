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
import { Appointment } from '../src/modules/appointment/appointment.model.js';
import { Lead } from '../src/modules/lead/lead.model.js';
import { Task } from '../src/modules/task/task.model.js';
import { Counter } from '../src/modules/appointment/counter.model.js';
import { runSeed, validateSeedSafety } from './seed.js';

/**
 * Restores demo appointments, leads, and tasks to a clean seeded state.
 * Refuses to run in production or against the test database.
 */
export async function resetDemoData(): Promise<void> {
  const uri = env.MONGODB_URI;
  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(uri);
  }

  const dbName = mongoose.connection.db?.databaseName;
  validateSeedSafety(uri, dbName, env.NODE_ENV === 'production', true, true);

  await Appointment.deleteMany({});
  await Lead.deleteMany({});
  await Task.deleteMany({});
  await Counter.deleteMany({});

  await runSeed({ reset: false, confirm: false, silent: true, skipSafetyCheckForTesting: true });
  console.log('Demo appointments, leads, and tasks restored.');
}

if (process.argv[1]?.endsWith('resetDemo.ts') || process.argv[1]?.endsWith('resetDemo.js')) {
  resetDemoData()
    .then(async () => {
      await mongoose.disconnect();
      process.exit(0);
    })
    .catch((err) => {
      console.error('Reset demo error:', (err as Error).message);
      process.exit(1);
    });
}
