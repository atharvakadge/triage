/*
 * HTTP-level checks that never reach the database: they prove that bad requests
 * are rejected early (by validation / auth middleware) with clear JSON errors.
 */
const request = require('supertest');
const createApp = require('../../src/app');
const escapeRegex = require('../../src/utils/escapeRegex');

const app = createApp();

describe('app without a database', () => {
  it('health check reports 503 when MongoDB is not connected', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(503);
    expect(res.body).toMatchObject({ status: 'degraded', database: 'disconnected' });
  });

  it('returns a JSON 404 for unknown routes', async () => {
    const res = await request(app).get('/api/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.error.message).toBe('Route not found: GET /api/does-not-exist');
  });

  it('returns 400 for a malformed JSON body', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": "broken');
    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Request body is not valid JSON');
  });

  it('rejects incident routes without a token', async () => {
    const res = await request(app).get('/api/incidents');
    expect(res.status).toBe(401);
  });

  it('rejects a tampered token', async () => {
    const res = await request(app).get('/api/incidents').set('Authorization', 'Bearer not.a.realtoken');
    expect(res.status).toBe(401);
    expect(res.body.error.message).toMatch(/invalid or has expired/);
  });

  it('validates the register payload before touching the database', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'A', email: 'nope', password: '123' });
    expect(res.status).toBe(400);
    expect(res.body.error.details.map((d) => d.field).sort()).toEqual(['email', 'name', 'password']);
  });

  it('sets security headers', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });
});

describe('escapeRegex', () => {
  it('makes special characters match literally', () => {
    const pattern = new RegExp(escapeRegex('api.v2 (beta)*'));
    expect(pattern.test('api.v2 (beta)*')).toBe(true);
    expect(pattern.test('apixv2 beta')).toBe(false);
  });
});
