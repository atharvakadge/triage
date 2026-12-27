// Keep in sync with server/src/constants/incident.js
export const SEVERITIES = ['SEV1', 'SEV2', 'SEV3', 'SEV4'];

export const SEVERITY_INFO = {
  SEV1: { label: 'Critical', help: 'Customer-facing outage or data loss' },
  SEV2: { label: 'Major', help: 'Important feature broken or badly degraded' },
  SEV3: { label: 'Minor', help: 'Something is wrong but there is a workaround' },
  SEV4: { label: 'Low', help: 'Cosmetic issue or very small impact' },
};

export const STATUSES = ['open', 'investigating', 'monitoring', 'resolved'];

export const STATUS_LABELS = {
  open: 'Open',
  investigating: 'Investigating',
  monitoring: 'Monitoring',
  resolved: 'Resolved',
};

export const SERVICE_SLUG = /^[a-z0-9]+(?:[-_.][a-z0-9]+)*$/;
