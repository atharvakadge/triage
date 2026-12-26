const { z } = require('zod');
const { SEVERITIES, STATUSES } = require('../constants/incident');

// "checkout-api", "orders-db", "media.v2" ... lowercase letters/numbers joined by - _ or .
const SERVICE_SLUG = /^[a-z0-9]+(?:[-_.][a-z0-9]+)*$/;

// Query strings often arrive as "" (e.g. ?status=). Treat that the same as "not provided".
const blankToUndefined = (value) => (value === '' ? undefined : value);

// "Title is required" when missing, "Title must be text" when it's e.g. a number.
const text = (label) =>
  z.string({
    error: (issue) => (issue.input === undefined ? `${label} is required` : `${label} must be text`),
  });

const title = text('Title')
  .trim()
  .min(5, 'Title must be at least 5 characters')
  .max(120, 'Title must be at most 120 characters');

const description = text('Description')
  .trim()
  .min(10, 'Describe the impact in at least 10 characters')
  .max(2000, 'Description must be at most 2000 characters');

const service = text('Service')
  .trim()
  .toLowerCase()
  .min(2, 'Service must be at least 2 characters')
  .max(50, 'Service must be at most 50 characters')
  .regex(SERVICE_SLUG, 'Use a service slug like checkout-api');

const severity = z.enum(SEVERITIES, { error: `Severity must be one of ${SEVERITIES.join(', ')}` });

const status = z.enum(STATUSES, { error: `Status must be one of ${STATUSES.join(', ')}` });

const createIncidentSchema = z.object({ title, description, service, severity });

// PATCH: any subset of the create fields, but at least one.
const updateIncidentSchema = createIncidentSchema
  .partial()
  .refine((changes) => Object.keys(changes).length > 0, {
    message: 'Provide at least one field to update',
  });

const statusChangeSchema = z
  .object({
    status,
    note: z.string().trim().max(1000, 'Note must be at most 1000 characters').optional(),
  })
  .refine((data) => data.status !== 'resolved' || Boolean(data.note), {
    message: 'Add a resolution note (what was wrong and how it was fixed) before resolving',
    path: ['note'],
  });

const noteSchema = z.object({
  message: text('Message')
    .trim()
    .min(1, 'Update cannot be empty')
    .max(1000, 'Update must be at most 1000 characters'),
});

const idParamSchema = z.object({
  id: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid incident id'),
});

const listQuerySchema = z.object({
  // "active" = anything that is not resolved yet.
  status: z.preprocess(blankToUndefined, z.enum([...STATUSES, 'active']).optional()),
  severity: z.preprocess(blankToUndefined, severity.optional()),
  q: z.preprocess(blankToUndefined, z.string().trim().max(100).optional()),
  page: z.preprocess(blankToUndefined, z.coerce.number().int().min(1).default(1)),
  limit: z.preprocess(blankToUndefined, z.coerce.number().int().min(1).max(50).default(10)),
});

module.exports = {
  SERVICE_SLUG,
  createIncidentSchema,
  updateIncidentSchema,
  statusChangeSchema,
  noteSchema,
  idParamSchema,
  listQuerySchema,
};
