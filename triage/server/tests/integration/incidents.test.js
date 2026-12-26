const mongoose = require('mongoose');
const Incident = require('../../src/models/Incident');
const {
  app,
  request,
  startDatabase,
  clearDatabase,
  stopDatabase,
  registerUser,
  auth,
  validIncident,
} = require('./helpers');

beforeAll(startDatabase);
afterEach(clearDatabase);
afterAll(stopDatabase);

async function createIncident(token, overrides) {
  const res = await request(app).post('/api/incidents').set(auth(token)).send(validIncident(overrides));
  expect(res.status).toBe(201);
  return res.body.data;
}

const changeStatus = (token, id, body) =>
  request(app).patch(`/api/incidents/${id}/status`).set(auth(token)).send(body);

describe('POST /api/incidents', () => {
  it('creates an open incident with a "created" timeline entry', async () => {
    const { token, user } = await registerUser();
    const res = await request(app)
      .post('/api/incidents')
      .set(auth(token))
      .send(validIncident({ service: 'Checkout-API' }));

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      status: 'open',
      service: 'checkout-api',
      resolvedAt: null,
      reportedBy: { _id: user._id, name: user.name },
      allowedTransitions: ['investigating', 'resolved'],
    });
    expect(res.body.data.timeline).toHaveLength(1);
    expect(res.body.data.timeline[0]).toMatchObject({ kind: 'created', author: { name: user.name } });

    expect(await Incident.countDocuments()).toBe(1);
  });

  it('returns 400 with details and saves nothing for invalid input', async () => {
    const { token } = await registerUser();
    const res = await request(app)
      .post('/api/incidents')
      .set(auth(token))
      .send(validIncident({ title: 'abc', severity: 'urgent' }));

    expect(res.status).toBe(400);
    expect(res.body.error.details.map((d) => d.field).sort()).toEqual(['severity', 'title']);
    expect(await Incident.countDocuments()).toBe(0);
  });

  it('requires a logged-in user', async () => {
    const res = await request(app).post('/api/incidents').send(validIncident());
    expect(res.status).toBe(401);
  });
});

describe('GET /api/incidents', () => {
  it('filters, searches and paginates', async () => {
    const { token } = await registerUser();
    await createIncident(token, {
      title: 'Checkout errors spike',
      service: 'checkout-api',
      severity: 'SEV1',
    });
    await createIncident(token, { title: 'Slow product search', service: 'search-api', severity: 'SEV3' });
    await createIncident(token, {
      title: 'Login emails delayed',
      service: 'notification-service',
      severity: 'SEV2',
    });

    const list = (query) => request(app).get('/api/incidents').query(query).set(auth(token));

    const bySeverity = await list({ severity: 'SEV1' });
    expect(bySeverity.status).toBe(200);
    expect(bySeverity.body.data.map((i) => i.title)).toEqual(['Checkout errors spike']);
    expect(bySeverity.body.data[0].timeline).toBeUndefined(); // list view is lightweight

    const search = await list({ q: 'SEARCH' }); // case-insensitive, matches title or service
    expect(search.body.data.map((i) => i.title)).toEqual(['Slow product search']);

    const literal = await list({ q: '.*' }); // regex characters are matched literally
    expect(literal.body.data).toHaveLength(0);

    const active = await list({ status: 'active' });
    expect(active.body.meta.total).toBe(3);

    const page2 = await list({ limit: 2, page: 2 });
    expect(page2.body.data).toHaveLength(1);
    expect(page2.body.meta).toEqual({ page: 2, limit: 2, total: 3, totalPages: 2 });
  });

  it('returns newest incidents first', async () => {
    const { token } = await registerUser();
    const older = await createIncident(token, { title: 'Older incident' });
    const newer = await createIncident(token, { title: 'Newer incident' });
    await Incident.collection.updateOne(
      { _id: new mongoose.Types.ObjectId(older._id) },
      { $set: { createdAt: new Date(Date.now() - 60_000) } }
    );

    const res = await request(app).get('/api/incidents').set(auth(token));
    expect(res.body.data.map((i) => i._id)).toEqual([newer._id, older._id]);
  });

  it('rejects an invalid filter value', async () => {
    const { token } = await registerUser();
    const res = await request(app).get('/api/incidents').query({ status: 'closed' }).set(auth(token));
    expect(res.status).toBe(400);
  });
});

describe('GET /api/incidents/:id', () => {
  it('returns 400 for a malformed id and 404 for a missing one', async () => {
    const { token } = await registerUser();

    const malformed = await request(app).get('/api/incidents/not-an-id').set(auth(token));
    expect(malformed.status).toBe(400);

    const missing = await request(app)
      .get(`/api/incidents/${new mongoose.Types.ObjectId()}`)
      .set(auth(token));
    expect(missing.status).toBe(404);
    expect(missing.body.error.message).toBe('Incident not found');
  });
});

describe('PATCH /api/incidents/:id/status', () => {
  it('walks through the workflow and records each step', async () => {
    const { token } = await registerUser();
    const incident = await createIncident(token);

    const investigating = await changeStatus(token, incident._id, {
      status: 'investigating',
      note: 'Paged on-call',
    });
    expect(investigating.status).toBe(200);
    expect(investigating.body.data.allowedTransitions).toEqual(['monitoring', 'resolved']);

    const resolved = await changeStatus(token, incident._id, {
      status: 'resolved',
      note: 'Rolled back release 2.14.1',
    });
    expect(resolved.status).toBe(200);
    expect(resolved.body.data.status).toBe('resolved');
    expect(resolved.body.data.resolvedAt).toEqual(expect.any(String));
    expect(resolved.body.data.allowedTransitions).toEqual(['investigating']);

    const { timeline } = resolved.body.data;
    expect(timeline.map((entry) => entry.kind)).toEqual(['created', 'status_change', 'status_change']);
    expect(timeline[2]).toMatchObject({
      from: 'investigating',
      to: 'resolved',
      message: 'Rolled back release 2.14.1',
    });
  });

  it('blocks transitions the workflow does not allow', async () => {
    const { token } = await registerUser();
    const incident = await createIncident(token);

    const res = await changeStatus(token, incident._id, { status: 'monitoring' });
    expect(res.status).toBe(409);
    expect(res.body.error.details).toEqual({ allowed: ['investigating', 'resolved'] });
  });

  it('rejects "changing" to the current status', async () => {
    const { token } = await registerUser();
    const incident = await createIncident(token);
    const res = await changeStatus(token, incident._id, { status: 'open' });
    expect(res.status).toBe(409);
  });

  it('requires a resolution note to resolve', async () => {
    const { token } = await registerUser();
    const incident = await createIncident(token);
    const res = await changeStatus(token, incident._id, { status: 'resolved' });
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].field).toBe('note');
  });

  it('clears resolvedAt when an incident is reopened', async () => {
    const { token } = await registerUser();
    const incident = await createIncident(token);
    await changeStatus(token, incident._id, { status: 'resolved', note: 'False alarm' });

    const reopened = await changeStatus(token, incident._id, {
      status: 'investigating',
      note: 'Errors are back',
    });
    expect(reopened.status).toBe(200);
    expect(reopened.body.data.status).toBe('investigating');
    expect(reopened.body.data.resolvedAt).toBeNull();
  });
});

describe('PATCH /api/incidents/:id', () => {
  it('updates details and logs what changed', async () => {
    const { token } = await registerUser();
    const incident = await createIncident(token, { severity: 'SEV3' });

    const res = await request(app)
      .patch(`/api/incidents/${incident._id}`)
      .set(auth(token))
      .send({ severity: 'SEV1', title: 'Checkout fully down' });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ severity: 'SEV1', title: 'Checkout fully down' });
    const lastEntry = res.body.data.timeline.at(-1);
    expect(lastEntry.kind).toBe('edited');
    expect(lastEntry.message).toContain('severity SEV3 → SEV1');
    expect(lastEntry.message).toContain('title');
  });

  it('does not add a timeline entry when nothing actually changed', async () => {
    const { token } = await registerUser();
    const incident = await createIncident(token, { severity: 'SEV2' });
    const res = await request(app)
      .patch(`/api/incidents/${incident._id}`)
      .set(auth(token))
      .send({ severity: 'SEV2' });
    expect(res.status).toBe(200);
    expect(res.body.data.timeline).toHaveLength(1);
  });

  it('rejects an empty update', async () => {
    const { token } = await registerUser();
    const incident = await createIncident(token);
    const res = await request(app).patch(`/api/incidents/${incident._id}`).set(auth(token)).send({});
    expect(res.status).toBe(400);
  });
});

describe('POST /api/incidents/:id/updates', () => {
  it('adds a note to the timeline, written by the current user', async () => {
    const reporter = await registerUser();
    const teammate = await registerUser();
    const incident = await createIncident(reporter.token);

    const res = await request(app)
      .post(`/api/incidents/${incident._id}/updates`)
      .set(auth(teammate.token))
      .send({ message: 'Error rate down to 2% after scaling pods' });

    expect(res.status).toBe(201);
    expect(res.body.data.timeline.at(-1)).toMatchObject({
      kind: 'note',
      message: 'Error rate down to 2% after scaling pods',
      author: { name: teammate.user.name },
    });
  });

  it('rejects an empty note', async () => {
    const { token } = await registerUser();
    const incident = await createIncident(token);
    const res = await request(app)
      .post(`/api/incidents/${incident._id}/updates`)
      .set(auth(token))
      .send({ message: '  ' });
    expect(res.status).toBe(400);
  });
});

describe('DELETE /api/incidents/:id', () => {
  it('only lets the reporter delete an incident', async () => {
    const reporter = await registerUser();
    const teammate = await registerUser();
    const incident = await createIncident(reporter.token);

    const forbidden = await request(app).delete(`/api/incidents/${incident._id}`).set(auth(teammate.token));
    expect(forbidden.status).toBe(403);
    expect(await Incident.countDocuments()).toBe(1);

    const deleted = await request(app).delete(`/api/incidents/${incident._id}`).set(auth(reporter.token));
    expect(deleted.status).toBe(204);

    const afterwards = await request(app).get(`/api/incidents/${incident._id}`).set(auth(reporter.token));
    expect(afterwards.status).toBe(404);
  });
});
