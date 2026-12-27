/*
 * Fills the database with two demo users and a realistic set of incidents.
 * Usage (from the server folder):  npm run seed
 *
 * WARNING: deletes ALL existing incidents and the demo users first.
 * Never run this against a production database.
 */
const mongoose = require('mongoose');
const { env, assertRequiredEnv } = require('../src/config/env');
const { connectDB, disconnectDB } = require('../src/config/db');
const User = require('../src/models/User');
const Incident = require('../src/models/Incident');

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

const DEMO_PASSWORD = 'demo1234';
const DEMO_USERS = [
  { key: 'demo', name: 'Demo User', email: 'demo@triage.dev' },
  { key: 'riya', name: 'Riya Mehta', email: 'riya@triage.dev' },
];

/*
 * Each incident: when it started (hoursAgo), who reported it, and its timeline.
 * Timeline steps use minutes after the incident started.
 */
const INCIDENTS = [
  {
    title: 'Checkout API returning 502s for card payments',
    description:
      'Roughly 18% of card payments fail with a 502 from checkout-api since the 2.14.1 deploy. UPI and wallet payments look fine.',
    service: 'checkout-api',
    severity: 'SEV1',
    reporter: 'demo',
    hoursAgo: 2,
    steps: [
      {
        at: 8,
        by: 'demo',
        kind: 'status_change',
        to: 'investigating',
        message: 'Paged on-call. Error rate is 18% on POST /pay.',
      },
      { at: 35, by: 'riya', kind: 'note', message: 'Rolling back to 2.14.0 to rule out the release.' },
      { at: 52, by: 'riya', kind: 'note', message: 'Rollback done. Errors down to 4% and dropping.' },
    ],
  },
  {
    title: 'Login emails delayed by 15+ minutes',
    description:
      'Users report magic-link and OTP emails arriving 15-20 minutes late. Queue depth alert fired at 09:40.',
    service: 'notification-service',
    severity: 'SEV2',
    reporter: 'riya',
    hoursAgo: 6,
    steps: [
      { at: 12, by: 'riya', kind: 'status_change', to: 'investigating', message: '' },
      { at: 40, by: 'riya', kind: 'note', message: 'Backlog at ~40k messages. Scaled workers from 3 to 8.' },
      {
        at: 95,
        by: 'demo',
        kind: 'status_change',
        to: 'monitoring',
        message: 'Backlog cleared. Watching for 2 hours before closing.',
      },
    ],
  },
  {
    title: 'Push notifications not delivered on Android',
    description:
      'No Android pushes delivered since this morning. iOS is unaffected. Possibly an expired FCM credential.',
    service: 'notification-service',
    severity: 'SEV2',
    reporter: 'demo',
    hoursAgo: 4,
    steps: [
      {
        at: 20,
        by: 'demo',
        kind: 'status_change',
        to: 'investigating',
        message: 'Checking FCM credentials and quota.',
      },
    ],
  },
  {
    title: 'Search results missing products added today',
    description:
      'Products created after ~06:00 do not appear in search. Product pages load fine, so it looks like the indexer.',
    service: 'search-indexer',
    severity: 'SEV3',
    reporter: 'riya',
    hoursAgo: 0.5,
    steps: [],
  },
  {
    title: 'Invoice generation cron skipped a run',
    description: 'The 02:00 invoice job did not run. Invoices for 140 customers were not generated on time.',
    service: 'billing-worker',
    severity: 'SEV3',
    reporter: 'demo',
    hoursAgo: 20,
    steps: [
      { at: 30, by: 'demo', kind: 'status_change', to: 'investigating', message: '' },
      {
        at: 75,
        by: 'demo',
        kind: 'note',
        message: 'Scheduler pod was evicted during node upgrade. Re-ran the job manually.',
      },
      {
        at: 90,
        by: 'demo',
        kind: 'status_change',
        to: 'monitoring',
        message: "Will confirm tonight's run completes.",
      },
    ],
  },
  {
    title: 'Dashboard charts load slowly for large accounts',
    description: 'Accounts with 50k+ orders wait 8-10 seconds for the analytics dashboard to render.',
    service: 'analytics-api',
    severity: 'SEV4',
    reporter: 'riya',
    hoursAgo: 26,
    steps: [],
  },
  {
    title: 'Database CPU pegged at 95% on primary',
    description: 'orders-db primary CPU at 95% and p99 latency on order endpoints above 3s.',
    service: 'orders-db',
    severity: 'SEV1',
    reporter: 'demo',
    hoursAgo: 72,
    steps: [
      {
        at: 5,
        by: 'demo',
        kind: 'status_change',
        to: 'investigating',
        message: 'Slow query log shows a full collection scan on orders by status.',
      },
      {
        at: 35,
        by: 'riya',
        kind: 'note',
        message: 'Added compound index { status: 1, createdAt: -1 }. CPU falling.',
      },
      {
        at: 75,
        by: 'demo',
        kind: 'status_change',
        to: 'resolved',
        message:
          'Root cause: index dropped by the v3.2 migration. Restored it and added an index check to the migration CI step.',
      },
    ],
  },
  {
    title: 'Image uploads failing with 413 errors',
    description: 'All uploads over 1 MB fail with 413 Request Entity Too Large.',
    service: 'media-service',
    severity: 'SEV2',
    reporter: 'riya',
    hoursAgo: 50,
    steps: [
      { at: 15, by: 'riya', kind: 'status_change', to: 'investigating', message: '' },
      {
        at: 170,
        by: 'riya',
        kind: 'status_change',
        to: 'resolved',
        message:
          'nginx client_max_body_size was reset to 1m by a config deploy. Restored 20m and added a config test.',
      },
    ],
  },
  {
    title: 'Intermittent 504s on order history page',
    description: 'About 1 in 50 requests to the order history page time out at the load balancer.',
    service: 'orders-api',
    severity: 'SEV3',
    reporter: 'demo',
    hoursAgo: 120,
    steps: [
      { at: 60, by: 'demo', kind: 'status_change', to: 'investigating', message: '' },
      {
        at: 240,
        by: 'demo',
        kind: 'status_change',
        to: 'monitoring',
        message: 'Raised the connection pool size from 10 to 30.',
      },
      {
        at: 480,
        by: 'riya',
        kind: 'status_change',
        to: 'resolved',
        message: 'No 504s for 4 hours. Pool exhaustion under peak load.',
      },
    ],
  },
  {
    title: 'TLS certificate for status page expires in 7 days',
    description: 'Auto-renewal failed for status.example.com. The certificate expires next week.',
    service: 'status-page',
    severity: 'SEV4',
    reporter: 'riya',
    hoursAgo: 140,
    steps: [
      {
        at: 50,
        by: 'riya',
        kind: 'status_change',
        to: 'resolved',
        message: 'Renewed manually. DNS challenge record was missing.',
      },
    ],
  },
];

/** Turns INCIDENTS into validated incident documents with realistic past timestamps. */
async function buildIncidentDocuments(users, now = Date.now()) {
  const documents = [];

  for (const item of INCIDENTS) {
    const startedAt = new Date(now - item.hoursAgo * HOUR);
    let status = 'open';
    let resolvedAt = null;

    const timeline = [
      {
        kind: 'created',
        message: 'Incident reported',
        author: users[item.reporter]._id,
        createdAt: startedAt,
      },
    ];

    for (const step of item.steps) {
      const at = new Date(startedAt.getTime() + step.at * MINUTE);
      const entry = { kind: step.kind, message: step.message, author: users[step.by]._id, createdAt: at };
      if (step.kind === 'status_change') {
        entry.from = status;
        entry.to = step.to;
        status = step.to;
        resolvedAt = status === 'resolved' ? at : null;
      }
      timeline.push(entry);
    }

    // Build through the model so the data is validated, then insert with our own timestamps.
    const incident = new Incident({
      title: item.title,
      description: item.description,
      service: item.service,
      severity: item.severity,
      status,
      resolvedAt,
      reportedBy: users[item.reporter]._id,
      timeline,
    });
    await incident.validate();

    const doc = incident.toObject();
    doc.createdAt = startedAt;
    doc.updatedAt = timeline[timeline.length - 1].createdAt;
    doc.timeline = doc.timeline.map((entry, i) => ({ ...entry, createdAt: timeline[i].createdAt }));
    documents.push(doc);
  }

  return documents;
}

async function seed() {
  if (env.nodeEnv === 'production') {
    throw new Error('Refusing to seed: NODE_ENV is production.');
  }
  assertRequiredEnv();
  await connectDB(env.mongoUri);

  await Incident.deleteMany({});
  await User.deleteMany({ email: { $in: DEMO_USERS.map((u) => u.email) } });

  const users = {};
  for (const { key, name, email } of DEMO_USERS) {
    users[key] = await User.create({ name, email, password: DEMO_PASSWORD }); // hashed by the model
  }

  const documents = await buildIncidentDocuments(users);

  // Native insert keeps our historical createdAt values (Mongoose would set them to "now").
  await Incident.collection.insertMany(documents);

  console.log(`Seeded ${DEMO_USERS.length} users and ${documents.length} incidents.`);
  console.log(`Log in with demo@triage.dev / ${DEMO_PASSWORD}`);
}

if (require.main === module) {
  seed()
    .catch((err) => {
      console.error('Seeding failed:', err.message);
      process.exitCode = 1;
    })
    .finally(() => {
      if (mongoose.connection.readyState !== 0) return disconnectDB();
      return undefined;
    });
}

module.exports = { buildIncidentDocuments, DEMO_USERS, INCIDENTS };
