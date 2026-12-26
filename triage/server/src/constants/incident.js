// SEV1 = most severe (customer-facing outage), SEV4 = minor issue.
const SEVERITIES = ['SEV1', 'SEV2', 'SEV3', 'SEV4'];

const STATUSES = ['open', 'investigating', 'monitoring', 'resolved'];

const TIMELINE_KINDS = ['created', 'note', 'status_change', 'edited'];

module.exports = { SEVERITIES, STATUSES, TIMELINE_KINDS };
