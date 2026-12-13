import dns from 'node:dns';

try {
  dns.setServers(['8.8.8.8', '8.8.4.4', '1.1.1.1']);
  if (dns.setDefaultResultOrder) {
    dns.setDefaultResultOrder('ipv4first');
  }
} catch {
  // Ignore
}

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';

describe('Health and Readiness Checks', () => {
  describe('GET /health', () => {
    it('returns 200 with status ok (liveness check, no DB call)', async () => {
      const res = await request(app).get('/health');
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('status', 'ok');
      expect(res.body).toHaveProperty('timestamp');
    });

    it('GET /api/v1/health returns 200 with status ok and no secrets or DB details', async () => {
      const res = await request(app).get('/api/v1/health');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveProperty('status', 'ok');
      expect(res.body.data).toHaveProperty('timestamp');
      expect(res.body.data).not.toHaveProperty('database');
    });
  });

  describe('GET /ready', () => {
    beforeAll(async () => {
      await connectDB();
    });

    afterAll(async () => {
      await disconnectDB();
    });

    it('returns 200 with status ready against test database', async () => {
      const res = await request(app).get('/ready');
      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        status: 'ready',
        database: 'connected',
      });
    });
  });
});
