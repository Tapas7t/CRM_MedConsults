import dns from 'node:dns';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { env } from '../src/config/env.js';
import {
  User,
  Doctor,
  Patient,
  Lead,
  Appointment,
  Counter,
  Note,
  Task,
  Activity,
  Notification,
  AuditLog,
  Token,
} from '../src/modules/index.js';

try {
  dns.setServers(['8.8.8.8', '8.8.4.4', '1.1.1.1']);
  if (dns.setDefaultResultOrder) {
    dns.setDefaultResultOrder('ipv4first');
  }
} catch {
  // Ignore if custom DNS is not permitted
}

const URI_FILE_PATH = path.join(os.tmpdir(), 'medconsults_crm_test_uri.txt');

export const EXPECTED_INDEXES = {
  appointments: [
    {
      name: 'doctorId_1_start_1',
      unique: true,
      hasPartialFilter: true,
    },
    {
      name: 'doctorId_1_queueDate_1_tokenNumber_1',
      unique: true,
    },
    {
      name: 'appointmentCode_1',
      unique: true,
    },
  ],
  tokens: [
    {
      name: 'expiresAt_1',
      ttl: 0,
    },
    {
      name: 'tokenHash_1',
      unique: true,
    },
  ],
  users: [
    {
      name: 'email_1',
      unique: true,
    },
  ],
  doctors: [
    {
      name: 'userId_1',
      unique: true,
    },
  ],
  patients: [
    {
      name: 'patientCode_1',
      unique: true,
    },
  ],
  counters: [
    {
      name: 'key_1',
      unique: true,
    },
    {
      name: 'expiresAt_1',
      ttl: 0,
    },
  ],
};

const allModels = [
  User,
  Doctor,
  Patient,
  Lead,
  Appointment,
  Counter,
  Note,
  Task,
  Activity,
  Notification,
  AuditLog,
  Token,
];

let indexesSynced = false;

export async function verifyExpectedIndexes(): Promise<void> {
  const models = [
    { name: 'Appointment', model: Appointment, checks: EXPECTED_INDEXES.appointments },
    { name: 'Token', model: Token, checks: EXPECTED_INDEXES.tokens },
    { name: 'User', model: User, checks: EXPECTED_INDEXES.users },
    { name: 'Doctor', model: Doctor, checks: EXPECTED_INDEXES.doctors },
    { name: 'Patient', model: Patient, checks: EXPECTED_INDEXES.patients },
    { name: 'Counter', model: Counter, checks: EXPECTED_INDEXES.counters },
  ];

  for (const { name, model, checks } of models) {
    const indexes = await model.collection.indexes();
    for (const check of checks) {
      const found = indexes.find((idx) => idx.name === check.name);
      if (!found) {
        throw new Error(`Expected index "${check.name}" is missing on model "${name}" (${model.collection.name})`);
      }
      if (check.unique && !found.unique) {
        throw new Error(`Expected index "${check.name}" on "${name}" must have unique: true`);
      }
      if (check.ttl !== undefined && found.expireAfterSeconds !== check.ttl) {
        throw new Error(
          `Expected index "${check.name}" on "${name}" must have expireAfterSeconds: ${check.ttl}, found: ${found.expireAfterSeconds}`
        );
      }
      if (check.hasPartialFilter && !found.partialFilterExpression) {
        throw new Error(
          `Expected partialFilterExpression on index "${check.name}" on "${name}" but none was found`
        );
      }
    }
  }
}

export async function syncAndVerifyTestIndexes(): Promise<void> {
  for (const model of allModels) {
    await model.syncIndexes();
  }
  await verifyExpectedIndexes();
  indexesSynced = true;
}

let standaloneMongod: MongoMemoryServer | null = null;

export async function getTestDbUri(): Promise<string> {
  if (process.env.TEST_TARGET === 'atlas') {
    if (env.MONGODB_URI_TEST === env.MONGODB_URI) {
      throw new Error('Refusal safety violation: MONGODB_URI_TEST cannot equal MONGODB_URI');
    }
    return env.MONGODB_URI_TEST;
  }

  if (process.env.TEST_MONGODB_URI) {
    return process.env.TEST_MONGODB_URI;
  }

  let baseUri = process.env.MONGODB_MEMORY_SERVER_URI;
  if (!baseUri && fs.existsSync(URI_FILE_PATH)) {
    try {
      baseUri = fs.readFileSync(URI_FILE_PATH, 'utf-8').trim();
    } catch {
      // Ignore
    }
  }

  if (!baseUri) {
    if (!standaloneMongod) {
      standaloneMongod = await MongoMemoryServer.create({
        binary: { version: '8.0.4' },
      });
    }
    baseUri = standaloneMongod.getUri();
  }

  const workerId = process.env.VITEST_POOL_ID || process.env.VITEST_WORKER_ID || '1';
  const url = new URL(baseUri);
  url.pathname = `/medconsults_test_worker_${workerId}`;
  process.env.TEST_MONGODB_URI = url.toString();
  return process.env.TEST_MONGODB_URI;
}

export async function connectTestDB(): Promise<typeof mongoose> {
  if (mongoose.connection.readyState === 0) {
    const uri = await getTestDbUri();
    await mongoose.connect(uri);
    if (!indexesSynced) {
      await syncAndVerifyTestIndexes();
    }
  }
  return mongoose;
}

export async function disconnectTestDB(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

export async function clearTestDB(): Promise<void> {
  if (mongoose.connection.readyState === 1 && mongoose.connection.db) {
    const collections = await mongoose.connection.db.collections();
    for (const collection of collections) {
      await collection.deleteMany({});
    }
  }
}
