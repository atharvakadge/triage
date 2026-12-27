/*
 * Shared setup for integration tests: a throwaway in-memory MongoDB per test file,
 * so tests never touch your real database.
 */
const os = require('os');
const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');
const createApp = require('../../src/app');

const app = createApp();
let mongod;

async function startDatabase() {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri(), { runtimeAdapters: { os } });
  // Wait until indexes (e.g. unique email) exist before tests run.
  await Promise.all(mongoose.modelNames().map((name) => mongoose.model(name).init()));
}

async function clearDatabase() {
  const collections = Object.values(mongoose.connection.collections);
  await Promise.all(collections.map((collection) => collection.deleteMany({})));
}

async function stopDatabase() {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
}

let userCount = 0;

async function registerUser(overrides = {}) {
  userCount += 1;
  const body = {
    name: `Tester ${userCount}`,
    email: `tester${userCount}@example.com`,
    password: 'password123',
    ...overrides,
  };
  const res = await request(app).post('/api/auth/register').send(body);
  if (res.status !== 201) {
    throw new Error(`Test setup failed to register a user: ${res.status} ${JSON.stringify(res.body)}`);
  }
  return { user: res.body.data.user, token: res.body.data.token, password: body.password };
}

const auth = (token) => ({ Authorization: `Bearer ${token}` });

const validIncident = (overrides = {}) => ({
  title: 'Checkout API returning 502s',
  description: 'Card payments failing for about 20% of users since 10:05',
  service: 'checkout-api',
  severity: 'SEV1',
  ...overrides,
});

module.exports = {
  app,
  request,
  startDatabase,
  clearDatabase,
  stopDatabase,
  registerUser,
  auth,
  validIncident,
};
