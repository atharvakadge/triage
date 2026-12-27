const createApp = require('./app');
const { env, assertRequiredEnv } = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');

async function start() {
  assertRequiredEnv();
  await connectDB(env.mongoUri);

  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(`Triage API listening on http://localhost:${env.port}`);
  });

  // Finish in-flight requests and close the DB connection on Ctrl+C / container stop.
  const shutdown = (signal) => {
    console.log(`${signal} received, shutting down...`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start().catch((err) => {
  console.error('Failed to start the server:', err.message);
  process.exit(1);
});
