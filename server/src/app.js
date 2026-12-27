const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const { env } = require('./config/env');
const healthRoutes = require('./routes/health.routes');
const authRoutes = require('./routes/auth.routes');
const incidentRoutes = require('./routes/incident.routes');
const statsRoutes = require('./routes/stats.routes');
const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');

/**
 * Builds the Express app without starting a server or connecting to MongoDB,
 * so tests can import it and send requests with supertest.
 */
function createApp() {
  const app = express();

  app.use(helmet()); // sensible security headers
  app.use(cors({ origin: env.clientOrigins }));
  app.use(express.json({ limit: '100kb' }));
  if (env.nodeEnv === 'development') app.use(morgan('dev'));

  app.use('/api/health', healthRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api/incidents', incidentRoutes);
  app.use('/api/stats', statsRoutes);

  // Order matters: 404 for unknown routes, then the error handler last.
  app.use(notFound);
  app.use(errorHandler);

  return app;
}

module.exports = createApp;
