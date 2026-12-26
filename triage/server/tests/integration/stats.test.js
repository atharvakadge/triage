const Incident = require('../../src/models/Incident');
const { app, request, startDatabase, clearDatabase, stopDatabase, registerUser, auth } = require('./helpers');

beforeAll(startDatabase);
afterEach(clearDatabase);
afterAll(stopDatabase);

const MINUTE = 60 * 1000;

describe('GET /api/stats', () => {
  it('returns zeros (not missing keys) for an empty database', async () => {
    const { token } = await registerUser();
    const res = await request(app).get('/api/stats').set(auth(token));

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      totals: { open: 0, investigating: 0, monitoring: 0, resolved: 0, active: 0, all: 0 },
      activeBySeverity: { SEV1: 0, SEV2: 0, SEV3: 0, SEV4: 0 },
      topServices: [],
      mttrMinutes: null,
      resolvedCount: 0,
    });
  });

  it('counts incidents and computes mean time to resolve', async () => {
    const { user, token } = await registerUser();
    const base = { description: 'Something is broken for users', reportedBy: user._id };

    const [fast, slow] = await Incident.create([
      { ...base, title: 'Resolved quickly', service: 'checkout-api', severity: 'SEV1', status: 'resolved' },
      { ...base, title: 'Resolved slowly', service: 'checkout-api', severity: 'SEV2', status: 'resolved' },
      { ...base, title: 'Still open', service: 'search-api', severity: 'SEV1' },
      {
        ...base,
        title: 'Being looked at',
        service: 'checkout-api',
        severity: 'SEV3',
        status: 'investigating',
      },
    ]);

    // Set the timestamps directly in MongoDB so the expected MTTR is exact:
    // 30 min and 90 min to resolve -> average 60 min.
    const now = Date.now();
    await Incident.collection.updateOne(
      { _id: fast._id },
      { $set: { createdAt: new Date(now - 30 * MINUTE), resolvedAt: new Date(now) } }
    );
    await Incident.collection.updateOne(
      { _id: slow._id },
      { $set: { createdAt: new Date(now - 90 * MINUTE), resolvedAt: new Date(now) } }
    );

    const res = await request(app).get('/api/stats').set(auth(token));

    expect(res.body.data.totals).toEqual({
      open: 1,
      investigating: 1,
      monitoring: 0,
      resolved: 2,
      active: 2,
      all: 4,
    });
    expect(res.body.data.activeBySeverity).toEqual({ SEV1: 1, SEV2: 0, SEV3: 1, SEV4: 0 });
    expect(res.body.data.topServices).toEqual([
      { service: 'checkout-api', total: 3, active: 1 },
      { service: 'search-api', total: 1, active: 1 },
    ]);
    expect(res.body.data.mttrMinutes).toBe(60);
    expect(res.body.data.resolvedCount).toBe(2);
  });

  it('requires a logged-in user', async () => {
    const res = await request(app).get('/api/stats');
    expect(res.status).toBe(401);
  });
});
