import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import { useApi } from '../hooks/useApi';
import { EmptyState, ErrorState, Loading } from '../components/States';
import { SeverityBadge, StatusBadge } from '../components/Badges';
import { SEVERITIES, SEVERITY_INFO, STATUSES, STATUS_LABELS } from '../utils/constants';
import { formatDateTime, shortId, timeAgo } from '../utils/format';

const PAGE_SIZE = 10;

/*
 * Filters live in the URL (?status=active&severity=SEV1&q=checkout&page=2),
 * so a filtered view can be refreshed, bookmarked or shared with a teammate.
 */
export default function IncidentListPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = {
    status: searchParams.get('status') || '',
    severity: searchParams.get('severity') || '',
    q: searchParams.get('q') || '',
    page: Math.max(1, Number(searchParams.get('page')) || 1),
  };

  const [searchText, setSearchText] = useState(filters.q);
  useEffect(() => setSearchText(filters.q), [filters.q]);

  const { data, error, loading, reload } = useApi(
    () => api.listIncidents({ ...filters, limit: PAGE_SIZE }),
    [filters.status, filters.severity, filters.q, filters.page]
  );

  function updateFilters(changes) {
    const next = { ...filters, ...changes };
    if (!('page' in changes)) next.page = 1; // a new filter starts again from page 1
    const params = {};
    for (const [key, value] of Object.entries(next)) {
      if (value && !(key === 'page' && value === 1)) params[key] = String(value);
    }
    setSearchParams(params);
  }

  const hasFilters = Boolean(filters.status || filters.severity || filters.q);

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Incidents</h1>
          <p className="muted">{data ? `${data.meta.total} matching` : 'All reported incidents'}</p>
        </div>
        <Link to="/incidents/new" className="btn btn-primary">
          Report incident
        </Link>
      </div>

      <div className="filters card">
        <form
          className="search"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            updateFilters({ q: searchText.trim() });
          }}
        >
          <label htmlFor="incident-search" className="sr-only">
            Search incidents
          </label>
          <input
            id="incident-search"
            type="search"
            placeholder="Search by title or service…"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
          />
          <button type="submit" className="btn btn-secondary">
            Search
          </button>
        </form>

        <label className="filter">
          <span>Status</span>
          <select value={filters.status} onChange={(e) => updateFilters({ status: e.target.value })}>
            <option value="">All</option>
            <option value="active">Active (not resolved)</option>
            {STATUSES.map((status) => (
              <option key={status} value={status}>
                {STATUS_LABELS[status]}
              </option>
            ))}
          </select>
        </label>

        <label className="filter">
          <span>Severity</span>
          <select value={filters.severity} onChange={(e) => updateFilters({ severity: e.target.value })}>
            <option value="">All</option>
            {SEVERITIES.map((severity) => (
              <option key={severity} value={severity}>
                {severity} · {SEVERITY_INFO[severity].label}
              </option>
            ))}
          </select>
        </label>

        {hasFilters && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSearchParams({})}>
            Clear filters
          </button>
        )}
      </div>

      {loading && !data && <Loading label="Loading incidents" />}
      {error && <ErrorState error={error} onRetry={reload} />}

      {data && data.data.length === 0 && (
        <EmptyState
          title={hasFilters ? 'No incidents match these filters' : 'No incidents yet'}
          action={
            hasFilters ? (
              <button type="button" className="btn btn-secondary" onClick={() => setSearchParams({})}>
                Clear filters
              </button>
            ) : (
              <Link to="/incidents/new" className="btn btn-primary">
                Report the first incident
              </Link>
            )
          }
        />
      )}

      {data && data.data.length > 0 && (
        <div className={`card table-card ${loading ? 'is-refreshing' : ''}`}>
          <table className="incident-table">
            <thead>
              <tr>
                <th>Severity</th>
                <th>Incident</th>
                <th>Status</th>
                <th>Reported</th>
              </tr>
            </thead>
            <tbody>
              {data.data.map((incident) => (
                <tr
                  key={incident._id}
                  onClick={() => navigate(`/incidents/${incident._id}`)}
                  className="clickable"
                >
                  <td>
                    <SeverityBadge severity={incident.severity} />
                  </td>
                  <td>
                    <Link
                      to={`/incidents/${incident._id}`}
                      className="incident-title"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {incident.title}
                    </Link>
                    <span className="meta">
                      <span className="mono">{shortId(incident._id)}</span> ·{' '}
                      <span className="mono">{incident.service}</span>
                    </span>
                  </td>
                  <td>
                    <StatusBadge status={incident.status} />
                  </td>
                  <td>
                    <time dateTime={incident.createdAt} title={formatDateTime(incident.createdAt)}>
                      {timeAgo(incident.createdAt)}
                    </time>
                    <span className="meta">by {incident.reportedBy?.name ?? 'deleted user'}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {data.meta.totalPages > 1 && (
            <nav className="pagination" aria-label="Pagination">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={filters.page <= 1}
                onClick={() => updateFilters({ page: filters.page - 1 })}
              >
                ← Previous
              </button>
              <span className="muted">
                Page {data.meta.page} of {data.meta.totalPages}
              </span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={filters.page >= data.meta.totalPages}
                onClick={() => updateFilters({ page: filters.page + 1 })}
              >
                Next →
              </button>
            </nav>
          )}
        </div>
      )}
    </div>
  );
}
