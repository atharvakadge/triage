const Incident = require('../models/Incident');
const { SEVERITIES, STATUSES } = require('../constants/incident');

const MS_PER_MINUTE = 60 * 1000;

/**
 * Dashboard numbers, computed by MongoDB in a single aggregation.
 * $facet runs several independent pipelines over the same documents.
 */
async function getDashboardStats() {
  const [result] = await Incident.aggregate([
    {
      $facet: {
        byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],

        activeBySeverity: [
          { $match: { status: { $ne: 'resolved' } } },
          { $group: { _id: '$severity', count: { $sum: 1 } } },
        ],

        topServices: [
          {
            $group: {
              _id: '$service',
              total: { $sum: 1 },
              active: { $sum: { $cond: [{ $ne: ['$status', 'resolved'] }, 1, 0] } },
            },
          },
          { $sort: { active: -1, total: -1, _id: 1 } },
          { $limit: 5 },
        ],

        // MTTR (mean time to resolve) = average of (resolvedAt - createdAt).
        resolution: [
          { $match: { status: 'resolved', resolvedAt: { $ne: null } } },
          {
            $group: {
              _id: null,
              avgMs: { $avg: { $subtract: ['$resolvedAt', '$createdAt'] } },
              count: { $sum: 1 },
            },
          },
        ],
      },
    },
  ]);

  // Start every status/severity at 0 so the dashboard never has missing keys.
  const totals = Object.fromEntries(STATUSES.map((status) => [status, 0]));
  for (const { _id, count } of result.byStatus) totals[_id] = count;
  const all = Object.values(totals).reduce((sum, n) => sum + n, 0);

  const activeBySeverity = Object.fromEntries(SEVERITIES.map((sev) => [sev, 0]));
  for (const { _id, count } of result.activeBySeverity) activeBySeverity[_id] = count;

  const resolution = result.resolution[0];

  return {
    totals: { ...totals, active: all - totals.resolved, all },
    activeBySeverity,
    topServices: result.topServices.map(({ _id, total, active }) => ({ service: _id, total, active })),
    mttrMinutes: resolution ? Math.round(resolution.avgMs / MS_PER_MINUTE) : null,
    resolvedCount: resolution ? resolution.count : 0,
  };
}

module.exports = { getDashboardStats };
