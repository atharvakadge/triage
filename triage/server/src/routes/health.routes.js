const express = require('express');
const mongoose = require('mongoose');

const router = express.Router();

// Used by uptime monitors / load balancers: 200 when the API can reach MongoDB, 503 when it can't.
router.get('/', (req, res) => {
  const dbConnected = mongoose.connection.readyState === 1;
  res.status(dbConnected ? 200 : 503).json({
    status: dbConnected ? 'ok' : 'degraded',
    database: dbConnected ? 'connected' : 'disconnected',
    uptimeSeconds: Math.round(process.uptime()),
  });
});

module.exports = router;
