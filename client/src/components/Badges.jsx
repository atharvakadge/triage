import { SEVERITY_INFO, STATUS_LABELS } from '../utils/constants';

export function SeverityBadge({ severity, withLabel = false }) {
  return (
    <span className={`badge sev sev-${severity.toLowerCase()}`} title={SEVERITY_INFO[severity]?.help}>
      {severity}
      {withLabel && <span className="badge-sub"> · {SEVERITY_INFO[severity]?.label}</span>}
    </span>
  );
}

export function StatusBadge({ status }) {
  return (
    <span className={`badge status status-${status}`}>
      <span className="status-dot" aria-hidden="true" />
      {STATUS_LABELS[status] || status}
    </span>
  );
}
