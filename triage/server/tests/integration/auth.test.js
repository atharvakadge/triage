const User = require('../../src/models/User');
const { app, request, startDatabase, clearDatabase, stopDatabase, registerUser, auth } = require('./helpers');

beforeAll(startDatabase);
afterEach(clearDatabase);
afterAll(stopDatabase);

describe('POST /api/auth/register', () => {
  it('creates an account and returns a token, never the password', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Asha', email: ' Asha@Example.com ', password: 'password123' });

    expect(res.status).toBe(201);
    expect(res.body.data.token).toEqual(expect.any(String));
    expect(res.body.data.user).toMatchObject({ name: 'Asha', email: 'asha@example.com' });
    expect(res.body.data.user.password).toBeUndefined();
  });

  it('stores a bcrypt hash instead of the plain password', async () => {
    await registerUser({ email: 'hash@example.com', password: 'password123' });
    const stored = await User.findOne({ email: 'hash@example.com' }).select('+password');
    expect(stored.password).not.toBe('password123');
    expect(stored.password).toMatch(/^\$2[aby]\$/);
  });

  it('rejects a duplicate email with 409', async () => {
    await registerUser({ email: 'dupe@example.com' });
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Someone', email: 'DUPE@example.com', password: 'password123' });
    expect(res.status).toBe(409);
  });
});

describe('POST /api/auth/login', () => {
  it('logs in with the right password', async () => {
    await registerUser({ email: 'login@example.com', password: 'password123' });
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'login@example.com', password: 'password123' });
    expect(res.status).toBe(200);
    expect(res.body.data.token).toEqual(expect.any(String));
  });

  it('gives the same 401 for a wrong password and an unknown email', async () => {
    await registerUser({ email: 'login@example.com', password: 'password123' });

    const wrongPassword = await request(app)
      .post('/api/auth/login')
      .send({ email: 'login@example.com', password: 'wrong-password' });
    const unknownEmail = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'password123' });

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body.error.message).toBe(unknownEmail.body.error.message);
  });
});

describe('GET /api/auth/me', () => {
  it('returns the logged-in user', async () => {
    const { token, user } = await registerUser();
    const res = await request(app).get('/api/auth/me').set(auth(token));
    expect(res.status).toBe(200);
    expect(res.body.data.user._id).toBe(user._id);
  });

  it('rejects a token for a deleted account', async () => {
    const { token, user } = await registerUser();
    await User.deleteOne({ _id: user._id });
    const res = await request(app).get('/api/auth/me').set(auth(token));
    expect(res.status).toBe(401);
  });
});
