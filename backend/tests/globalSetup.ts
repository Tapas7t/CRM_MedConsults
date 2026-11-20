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
  Settings,
} from '../src/modules/index.js';

try {
  dns.setServers(['8.8.8.8', '8.8.4.4', '1.1.1.1']);
  if (dns.setDefaultResultOrder) {
    dns.setDefaultResultOrder('ipv4first');
  }
} catch {
  // Ignore
}

export const TEST_URI_FILE_PATH = path.join(os.tmpdir(), 'medconsults_crm_test_uri.txt');

let mongod: MongoMemoryServer | null = null;

export async function setup() {
  const isAtlas =
    process.env.TEST_TARGET === 'atlas' ||
    process.argv.some((arg) => arg.includes('smoke.atlas'));

  if (isAtlas) {
    if (env.MONGODB_URI_TEST === env.MONGODB_URI) {
      throw new Error(
        'Refusal safety check: MONGODB_URI_TEST cannot be identical to development database MONGODB_URI'
      );
    }
    await mongoose.connect(env.MONGODB_URI_TEST);
    const models = [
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
    for (const model of models) {
      await model.syncIndexes();
    }
    await mongoose.disconnect();
    return;
  }

  // In-memory MongoDB 8.0 instance
  mongod = await MongoMemoryServer.create({
    binary: {
      version: '8.0.4',
    },
  });

  const uri = mongod.getUri();
  process.env.MONGODB_MEMORY_SERVER_URI = uri;
  fs.writeFileSync(TEST_URI_FILE_PATH, uri, 'utf-8');

  return async () => {
    if (mongod) {
      await mongod.stop();
      mongod = null;
    }
    try {
      if (fs.existsSync(TEST_URI_FILE_PATH)) {
        fs.unlinkSync(TEST_URI_FILE_PATH);
      }
    } catch {
      // Ignore cleanup error
    }
  };
}
