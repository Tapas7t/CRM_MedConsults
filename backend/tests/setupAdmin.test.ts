import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { connectTestDB, clearTestDB, disconnectTestDB } from './testHelper.js';
import { UserModel } from '../src/modules/user/user.model.js';
import { AuditLog } from '../src/modules/auditLog/auditLog.model.js';

const VALID_SETUP_TOKEN = 'setup_token_at_least_32_characters_long_12345';

describe('First-Time Admin Setup (/api/v1/setup)', () => {
  beforeAll(async () => {
    await connectTestDB();
  });

  afterAll(async () => {
    delete process.env.SETUP_TOKEN;
    delete process.env.RATE_LIMIT_MAX_SETUP;
    await disconnectTestDB();
  });

  beforeEach(async () => {
    await clearTestDB();
    delete process.env.SETUP_TOKEN;
    delete process.env.RATE_LIMIT_MAX_SETUP;
  });

  it('reports needsSetup: false when SETUP_TOKEN is missing or too short, and true when configured with 0 admins', async () => {
    const missing = await request(app).get('/api/v1/setup/status');
    expect(missing.status).toBe(200);
    expect(missing.body.data).toEqual({ needsSetup: false });

    process.env.SETUP_TOKEN = 'too-short';
    const shortRes = await request(app).get('/api/v1/setup/status');
    expect(shortRes.status).toBe(200);
    expect(shortRes.body.data).toEqual({ needsSetup: false });

    process.env.SETUP_TOKEN = VALID_SETUP_TOKEN;
    const readyRes = await request(app).get('/api/v1/setup/status');
    expect(readyRes.status).toBe(200);
    expect(readyRes.body.data).toEqual({ needsSetup: true });
  });

  it('rejects wrong token, missing token, and weak password without echoing secrets', async () => {
    process.env.SETUP_TOKEN = VALID_SETUP_TOKEN;

    const missingToken = await request(app).post('/api/v1/setup/admin').send({
      setupToken: '',
      name: 'First Admin',
      email: 'first.admin@test.com',
      password: 'StrongPassword123!',
    });
    expect(missingToken.status).toBe(400);

    const wrongToken = await request(app).post('/api/v1/setup/admin').send({
      setupToken: 'wrong_token_value_12345',
      name: 'First Admin',
      email: 'first.admin@test.com',
      password: 'StrongPassword123!',
    });
    expect(wrongToken.status).toBe(403);
    expect(JSON.stringify(wrongToken.body)).not.toContain(VALID_SETUP_TOKEN);
    expect(JSON.stringify(wrongToken.body)).not.toContain('wrong_token_value_12345');

    const weakPw = await request(app).post('/api/v1/setup/admin').send({
      setupToken: VALID_SETUP_TOKEN,
      name: 'First Admin',
      email: 'first.admin@test.com',
      password: 'weak',
    });
    expect(weakPw.status).toBe(400);
    expect(JSON.stringify(weakPw.body)).not.toContain(VALID_SETUP_TOKEN);
  });

  it('creates the first verified admin, writes audit log without token/password, and returns 404 permanently afterwards', async () => {
    process.env.SETUP_TOKEN = VALID_SETUP_TOKEN;

    const res = await request(app).post('/api/v1/setup/admin').send({
      setupToken: VALID_SETUP_TOKEN,
      name: 'Initial Admin',
      email: 'initial.admin@test.com',
      password: 'StrongPassword123!',
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.role).toBe('admin');
    expect(res.body.data.user.status).toBe('active');
    expect(res.body.data.user.emailVerified).toBe(true);
    expect(JSON.stringify(res.body)).not.toContain(VALID_SETUP_TOKEN);
    expect(JSON.stringify(res.body)).not.toContain('StrongPassword123!');

    const audit = await AuditLog.findOne({ action: 'SETUP_ADMIN_CREATED' });
    expect(audit).not.toBeNull();
    expect(JSON.stringify(audit?.toJSON())).not.toContain(VALID_SETUP_TOKEN);
    expect(JSON.stringify(audit?.toJSON())).not.toContain('StrongPassword123!');

    const statusAfter = await request(app).get('/api/v1/setup/status');
    expect(statusAfter.body.data).toEqual({ needsSetup: false });

    const secondAttempt = await request(app).post('/api/v1/setup/admin').send({
      setupToken: VALID_SETUP_TOKEN,
      name: 'Second Admin',
      email: 'second.admin@test.com',
      password: 'StrongPassword123!',
    });
    expect(secondAttempt.status).toBe(404);
  });

  it('allows only one admin under concurrent setup requests', async () => {
    process.env.SETUP_TOKEN = VALID_SETUP_TOKEN;

    const [r1, r2] = await Promise.all([
      request(app).post('/api/v1/setup/admin').send({
        setupToken: VALID_SETUP_TOKEN,
        name: 'Race Admin 1',
        email: 'race1.admin@test.com',
        password: 'StrongPassword123!',
      }),
      request(app).post('/api/v1/setup/admin').send({
        setupToken: VALID_SETUP_TOKEN,
        name: 'Race Admin 2',
        email: 'race2.admin@test.com',
        password: 'StrongPassword123!',
      }),
    ]);

    expect([r1.status, r2.status].sort()).toEqual([201, 404]);
    const adminCount = await UserModel.countDocuments({ role: 'admin', isDeleted: false });
    expect(adminCount).toBe(1);
  });

  it('enforces strict rate limiting per IP on POST /api/v1/setup/admin', async () => {
    process.env.SETUP_TOKEN = VALID_SETUP_TOKEN;
    process.env.RATE_LIMIT_MAX_SETUP = '1';

    await request(app).post('/api/v1/setup/admin').send({
      setupToken: 'wrong-token-1',
      name: 'Rate Admin',
      email: 'rate.admin@test.com',
      password: 'StrongPassword123!',
    });

    const limited = await request(app).post('/api/v1/setup/admin').send({
      setupToken: 'wrong-token-2',
      name: 'Rate Admin',
      email: 'rate.admin@test.com',
      password: 'StrongPassword123!',
    });

    expect(limited.status).toBe(429);
    expect(limited.body.error.code).toBe('RATE_LIMIT_EXCEEDED');
  });
});
