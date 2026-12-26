const mongoose = require('mongoose');
const { SEVERITIES, STATUSES, TIMELINE_KINDS } = require('../constants/incident');

const { ObjectId } = mongoose.Schema.Types;

/**
 * One entry in an incident's history: when it was reported, every status change,
 * every edit and every note a teammate posted.
 */
const timelineEntrySchema = new mongoose.Schema(
  {
    kind: { type: String, enum: TIMELINE_KINDS, required: true },
    message: { type: String, trim: true, maxlength: 1000, default: '' },
    // Only set on status_change entries.
    from: { type: String, enum: STATUSES },
    to: { type: String, enum: STATUSES },
    author: { type: ObjectId, ref: 'User', required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

const incidentSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, minlength: 5, maxlength: 120 },
    description: { type: String, required: true, trim: true, minlength: 10, maxlength: 2000 },
    // Name of the affected service, stored as a lowercase slug, e.g. "checkout-api".
    service: { type: String, required: true, trim: true, lowercase: true, maxlength: 50 },
    severity: { type: String, enum: SEVERITIES, required: true },
    status: { type: String, enum: STATUSES, default: 'open' },
    reportedBy: { type: ObjectId, ref: 'User', required: true },
    // Set when the incident is resolved, cleared if it is reopened. Used for MTTR.
    resolvedAt: { type: Date, default: null },
    timeline: { type: [timelineEntrySchema], default: [] },
  },
  { timestamps: true, versionKey: false }
);

// Supports the list page's filters (status / severity) sorted by newest first.
incidentSchema.index({ status: 1, severity: 1, createdAt: -1 });
incidentSchema.index({ service: 1 });

module.exports = mongoose.model('Incident', incidentSchema);
