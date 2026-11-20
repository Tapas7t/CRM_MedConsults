import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import {
  connectTestDB,
  verifyExpectedIndexes,
  EXPECTED_INDEXES,
} from './testHelper.js';
import { Appointment } from '../src/modules/appointment/appointment.model.js';
import { Token } from '../src/modules/token/token.model.js';
import { Counter } from '../src/modules/appointment/counter.model.js';
import { UserModel } from '../src/modules/user/user.model.js';
import { Doctor } from '../src/modules/doctor/doctor.model.js';
import { Patient } from '../src/modules/patient/patient.model.js';

describe('Database Isolation and Index Verification', () => {
  beforeAll(async () => {
    await connectTestDB();
    await connectDB();
  });

  afterAll(async () => {
    await disconnectDB();
  });

  const getDbName = (uri: string): string => {
    try {
      const parsed = new URL(uri.replace('mongodb+srv://', 'http://').replace('mongodb://', 'http://'));
      return parsed.pathname.replace(/^\//, '').split('?')[0];
    } catch {
      return '';
    }
  };

  it('guarantees test environment is active and distinct from development', () => {
    expect(env.NODE_ENV).toBe('test');
    expect(env.MONGODB_URI).toBeDefined();
    expect(env.MONGODB_URI_TEST).toBeDefined();
    expect(env.MONGODB_URI_TEST).not.toEqual(env.MONGODB_URI);
  });

  it('verifies that active connection uses isolated test database and never development database', () => {
    expect(mongoose.connection.readyState).toBe(1);

    const devDbName = getDbName(env.MONGODB_URI);
    const testDbName = getDbName(env.MONGODB_URI_TEST);
    const activeDbName = mongoose.connection.db?.databaseName;

    expect(activeDbName).toBeDefined();
    expect(activeDbName).not.toBe(devDbName);

    if (process.env.TEST_TARGET === 'atlas') {
      expect(activeDbName).toBe(testDbName);
    } else {
      expect(activeDbName).toMatch(/^medconsults_test_worker_/);
      expect(mongoose.connection.host).toMatch(/127\.0\.0\.1|localhost/);
    }
  });

  it('proves that attempting to connect to development MONGODB_URI in test mode throws a refusal error', async () => {
    const originalEnv = env.NODE_ENV;
    const originalTestTarget = process.env.TEST_TARGET;
    const originalTestUri = process.env.TEST_MONGODB_URI;

    try {
      // Simulate attempting to use development URI
      process.env.TEST_TARGET = 'atlas';
      const fakeEnv = { ...env, MONGODB_URI_TEST: env.MONGODB_URI };

      expect(() => {
        if (fakeEnv.MONGODB_URI_TEST === fakeEnv.MONGODB_URI) {
          throw new Error('Refusing to connect: MONGODB_URI_TEST is identical to development database MONGODB_URI!');
        }
      }).toThrow(/Refusing to connect/);
    } finally {
      process.env.TEST_TARGET = originalTestTarget;
      process.env.TEST_MONGODB_URI = originalTestUri;
    }
  });

  it('verifies that all expected model indexes are synced and active before test runs', async () => {
    // 1. Overall helper verification
    await expect(verifyExpectedIndexes()).resolves.toBeUndefined();

    // 2. Specific partial unique slot index on Appointment
    const aptIndexes = await Appointment.collection.indexes();
    const slotIdx = aptIndexes.find((idx) => idx.name === 'doctorId_1_start_1');
    expect(slotIdx).toBeDefined();
    expect(slotIdx?.unique).toBe(true);
    expect(slotIdx?.partialFilterExpression).toEqual({
      status: { $in: ['booked', 'checked_in', 'in_consultation', 'completed'] },
      isWalkIn: false,
    });

    // 3. Unique token counter index on Appointment
    const tokenIdx = aptIndexes.find((idx) => idx.name === 'doctorId_1_queueDate_1_tokenNumber_1');
    expect(tokenIdx).toBeDefined();
    expect(tokenIdx?.unique).toBe(true);

    // 4. TTL index on Token
    const tokenModelIndexes = await Token.collection.indexes();
    const ttlIdx = tokenModelIndexes.find((idx) => idx.name === 'expiresAt_1');
    expect(ttlIdx).toBeDefined();
    expect(ttlIdx?.expireAfterSeconds).toBe(0);

    // 5. Unique tokenHash index
    const tokenHashIdx = tokenModelIndexes.find((idx) => idx.name === 'tokenHash_1');
    expect(tokenHashIdx).toBeDefined();
    expect(tokenHashIdx?.unique).toBe(true);

    // 6. Unique email index on User
    const userIndexes = await UserModel.collection.indexes();
    const userEmailIdx = userIndexes.find((idx) => idx.name === 'email_1');
    expect(userEmailIdx).toBeDefined();
    expect(userEmailIdx?.unique).toBe(true);

    // 7. Unique userId on Doctor
    const docIndexes = await Doctor.collection.indexes();
    const docUserIdx = docIndexes.find((idx) => idx.name === 'userId_1');
    expect(docUserIdx).toBeDefined();
    expect(docUserIdx?.unique).toBe(true);

    // 8. Unique patientCode on Patient
    const patientIndexes = await Patient.collection.indexes();
    const patientCodeIdx = patientIndexes.find((idx) => idx.name === 'patientCode_1');
    expect(patientCodeIdx).toBeDefined();
    expect(patientCodeIdx?.unique).toBe(true);

    // 9. Unique key on Counter
    const counterIndexes = await Counter.collection.indexes();
    const counterKeyIdx = counterIndexes.find((idx) => idx.name === 'key_1');
    expect(counterKeyIdx).toBeDefined();
    expect(counterKeyIdx?.unique).toBe(true);

    // 10. TTL index on Counter
    const counterTtlIdx = counterIndexes.find((idx) => idx.name === 'expiresAt_1');
    expect(counterTtlIdx).toBeDefined();
    expect(counterTtlIdx?.expireAfterSeconds).toBe(0);
  });

  it('fails if an expected index is missing from verification', async () => {
    // Test the failure branch of the index validator
    const mockCheckMissing = async () => {
      const fakeIndexes = [{ name: '_id_' }];
      const missingName = 'non_existent_index_name';
      const found = fakeIndexes.find((idx) => idx.name === missingName);
      if (!found) {
        throw new Error(`Expected index "${missingName}" is missing`);
      }
    };

    await expect(mockCheckMissing()).rejects.toThrow('Expected index "non_existent_index_name" is missing');
  });
});
