const { getDashboardStats } = require('../services/stats.service');

async function dashboard(req, res) {
  res.json({ data: await getDashboardStats() });
}

module.exports = { dashboard };
