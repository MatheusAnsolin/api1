import request from 'supertest';
import { createTestApp, type TestApp } from './utils/test-app.js';

describe('Health (e2e) [CA-04]', () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await createTestApp();
  });

  afterAll(async () => {
    await t.app.close();
  });

  it('GET /health responde sem consultar o banco', async () => {
    const res = await request(t.http).get('/health').expect(200);
    expect(res.body).toEqual({ status: 'ok' });
    expect(res.headers['x-request-id']).toBeTruthy();
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('GET /health/ready confirma o banco', async () => {
    const res = await request(t.http).get('/health/ready').expect(200);
    expect(res.body).toEqual({ status: 'ok', db: 'ok' });
  });
});
