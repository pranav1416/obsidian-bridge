// services/mcp/test/auth.test.js
import { jest } from '@jest/globals';
import express from 'express';
import request from 'supertest';
import { bearerAuth } from '../src/auth.js';

function makeApp(token) {
  const app = express();
  app.use(bearerAuth(token));
  app.get('/test', (req, res) => res.json({ ok: true }));
  return app;
}

test('allows request with correct Bearer token', async () => {
  const app = makeApp('secret-token');
  const res = await request(app)
    .get('/test')
    .set('Authorization', 'Bearer secret-token');
  expect(res.status).toBe(200);
  expect(res.body.ok).toBe(true);
});

test('rejects request with wrong token', async () => {
  const app = makeApp('secret-token');
  const res = await request(app)
    .get('/test')
    .set('Authorization', 'Bearer wrong-token');
  expect(res.status).toBe(401);
});

test('rejects request with no Authorization header', async () => {
  const app = makeApp('secret-token');
  const res = await request(app).get('/test');
  expect(res.status).toBe(401);
});

test('rejects malformed Authorization header', async () => {
  const app = makeApp('secret-token');
  const res = await request(app)
    .get('/test')
    .set('Authorization', 'Basic secret-token');
  expect(res.status).toBe(401);
});
