import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { useApi } from '../hooks/useApi';
import { EmptyState, ErrorState, Loading } from '../components/States';
import { SeverityBadge } from '../components/Badges';
import IncidentRow from '../components/IncidentRow';
import { SEVERITIES } from '../utils/constants';
import { formatDuration } from '../utils/format';

function StatCard({ label, value, hint, tone }) {
  return (
    <div className={`stat-card ${tone ? `stat-${tone}` : ''}`}>
      <span className="stat-label">{label}</span>
      <span className="stat-value">{value}</span>
      {hint && <span className="stat-hint">{hint}</span>}
    </div>
  );
}

function ActiveIncidents() {
  const { data, error, loading, reload } = useApi(
    () => api.listIncidents({ status: 'active', limit: 6 }),
    []
  );

  if (loading) return <Loading label="Loading active incidents" />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (data.data.length === 0) return <EmptyState title="All clear">Nothing is open right now.</EmptyState>;

  return (
    <>
      <ul className="incident-rows">
        {data.data.map((incident) => (
          <IncidentRow key={incident._id} incident={incident} />
        ))}
      </ul>
      {data.meta.total > data.data.length && (
        <Link to="/incidents?status=active" className="card-link">
          View all {data.meta.total} active incidents →
        </Link>
      )}
    </>
  );
}

export default function DashboardPage() {
  const { data, error, loading, reload } = useApi(() => api.stats(), []);

  if (loading) return <Loading label="Loading dashboard" />;
  if (error) return <ErrorState error={error} onRetry={reload} />;

  const { totals, activeBySeverity, topServices, mttrMinutes, resolvedCount } = data.data;

  if (totals.all === 0) {
    return (
      <EmptyState
        title="No incidents yet"
        action={
          <Link to="/incidents/new" className="btn btn-primary">
            Report the first incident
          </Link>
        }
      >
        When something breaks, report it here so the team can track it from first alert to resolution.
      </EmptyState>
    );
  }

  const busiestSeverity = Math.max(1, ...Object.values(activeBySeverity));

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Dashboard</h1>
          <p className="muted">What needs attention right now.</p>
        </div>
      </div>

      <section className="stat-grid" aria-label="Summary">
        <StatCard label="Active incidents" value={totals.active} tone={totals.active > 0 ? 'alert' : 'ok'} />
        <StatCard
          label="Active SEV1"
          value={activeBySeverity.SEV1}
          tone={activeBySeverity.SEV1 > 0 ? 'alert' : 'ok'}
        />
        <StatCard label="Resolved" value={totals.resolved} hint={`of ${totals.all} reported`} />
        <StatCard
          label="Mean time to resolve"
          value={formatDuration(mttrMinutes)}
          hint={resolvedCount ? `across ${resolvedCount} resolved` : 'nothing resolved yet'}
        />
      </section>

      <div className="dash-grid">
        <section className="card">
          <h2 className="card-title">Active incidents</h2>
          <ActiveIncidents />
        </section>

        <div className="dash-side">
          <section className="card">
            <h2 className="card-title">Active by severity</h2>
            <ul className="bars">
              {SEVERITIES.map((severity) => (
                <li key={severity}>
                  <SeverityBadge severity={severity} />
                  <span className="bar-track">
                    <span
                      className={`bar-fill sev-fill-${severity.toLowerCase()}`}
                      style={{ width: `${(activeBySeverity[severity] / busiestSeverity) * 100}%` }}
                    />
                  </span>
                  <span className="bar-count">{activeBySeverity[severity]}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="card">
            <h2 className="card-title">Most affected services</h2>
            <table className="mini-table">
              <thead>
                <tr>
                  <th>Service</th>
                  <th className="num">Active</th>
                  <th className="num">Total</th>
                </tr>
              </thead>
              <tbody>
                {topServices.map((row) => (
                  <tr key={row.service}>
                    <td>
                      <Link to={`/incidents?q=${encodeURIComponent(row.service)}`} className="mono">
                        {row.service}
                      </Link>
                    </td>
                    <td className="num">{row.active}</td>
                    <td className="num">{row.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
      </div>
    </div>
  );
}
