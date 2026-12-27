import { Link } from 'react-router-dom';
import { SeverityBadge, StatusBadge } from './Badges';
import { formatDateTime, timeAgo } from '../utils/format';

/** Compact incident line used on the dashboard. */
export default function IncidentRow({ incident }) {
  return (
    <li className="incident-row">
      <SeverityBadge severity={incident.severity} />
      <div className="incident-row-main">
        <Link to={`/incidents/${incident._id}`} className="incident-title">
          {incident.title}
        </Link>
        <span className="meta">
          <span className="mono">{incident.service}</span> ·{' '}
          <time dateTime={incident.createdAt} title={formatDateTime(incident.createdAt)}>
            {timeAgo(incident.createdAt)}
          </time>
        </span>
      </div>
      <StatusBadge status={incident.status} />
    </li>
  );
}
