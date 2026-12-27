const Incident = require('../models/Incident');
const AppError = require('../utils/AppError');
const escapeRegex = require('../utils/escapeRegex');
const { allowedNext, canTransition } = require('../utils/statusFlow');

/*
 * Business rules for incidents live here, not in the controllers.
 * Controllers deal with HTTP (req/res); this file deals with "what is allowed to happen".
 */

const DETAIL_POPULATE = [
  { path: 'reportedBy', select: 'name email' },
  { path: 'timeline.author', select: 'name' },
];

function buildListFilter({ status, severity, q }) {
  const filter = {};

  if (status === 'active') filter.status = { $ne: 'resolved' };
  else if (status) filter.status = status;

  if (severity) filter.severity = severity;

  if (q) {
    const pattern = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ title: pattern }, { service: pattern }];
  }

  return filter;
}

async function listIncidents(query) {
  const { page, limit } = query;
  const filter = buildListFilter(query);

  // Run the page query and the count in parallel.
  const [items, total] = await Promise.all([
    Incident.find(filter)
      .select('-timeline') // the list page doesn't need the full history
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('reportedBy', 'name')
      .lean(),
    Incident.countDocuments(filter),
  ]);

  return {
    items,
    meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

async function findIncidentOr404(id) {
  const incident = await Incident.findById(id);
  if (!incident) throw new AppError(404, 'Incident not found');
  return incident;
}

/** Shape sent to the detail page: the incident + which status buttons to show. */
async function toDetail(incident) {
  await incident.populate(DETAIL_POPULATE);
  return { ...incident.toJSON(), allowedTransitions: allowedNext(incident.status) };
}

async function getIncident(id) {
  return toDetail(await findIncidentOr404(id));
}

async function createIncident(data, user) {
  const incident = await Incident.create({
    ...data,
    reportedBy: user._id,
    timeline: [{ kind: 'created', message: 'Incident reported', author: user._id }],
  });
  return toDetail(incident);
}

async function updateIncident(id, changes, user) {
  const incident = await findIncidentOr404(id);

  const changed = [];
  for (const [field, value] of Object.entries(changes)) {
    if (incident[field] === value) continue;
    // Severity escalations matter in a post-mortem, so log the before/after values.
    changed.push(field === 'severity' ? `severity ${incident.severity} → ${value}` : field);
    incident[field] = value;
  }

  if (changed.length === 0) return toDetail(incident);

  incident.timeline.push({ kind: 'edited', message: `Updated ${changed.join(', ')}`, author: user._id });
  await incident.save();
  return toDetail(incident);
}

async function changeStatus(id, { status, note }, user) {
  const incident = await findIncidentOr404(id);
  const from = incident.status;

  if (from === status) {
    throw new AppError(409, `Incident is already ${status}`);
  }
  if (!canTransition(from, status)) {
    throw new AppError(409, `Cannot move an incident from ${from} to ${status}`, {
      allowed: allowedNext(from),
    });
  }

  incident.status = status;
  incident.resolvedAt = status === 'resolved' ? new Date() : null;
  incident.timeline.push({ kind: 'status_change', from, to: status, message: note || '', author: user._id });

  await incident.save();
  return toDetail(incident);
}

async function addUpdate(id, message, user) {
  const incident = await findIncidentOr404(id);
  incident.timeline.push({ kind: 'note', message, author: user._id });
  await incident.save();
  return toDetail(incident);
}

async function deleteIncident(id, user) {
  const incident = await findIncidentOr404(id);
  if (!incident.reportedBy.equals(user._id)) {
    throw new AppError(403, 'Only the person who reported this incident can delete it');
  }
  await incident.deleteOne();
}

module.exports = {
  buildListFilter,
  listIncidents,
  getIncident,
  createIncident,
  updateIncident,
  changeStatus,
  addUpdate,
  deleteIncident,
};
