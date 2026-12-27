import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, describeError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useApi } from '../hooks/useApi';
import { EmptyState, ErrorState, FormError, Loading } from '../components/States';
import { SeverityBadge, StatusBadge } from '../components/Badges';
import IncidentForm from '../components/IncidentForm';
import StatusActions from '../components/StatusActions';
import Timeline from '../components/Timeline';
import { formatDateTime, formatDuration, minutesBetween, shortId, timeAgo } from '../utils/format';

export default function IncidentDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { data, error, loading, reload, setData } = useApi(() => api.getIncident(id), [id]);
  const [editing, setEditing] = useState(false);
  const [actionError, setActionError] = useState('');

  if (loading && !data) return <Loading label="Loading incident" />;

  if (error) {
    if (error.status === 404 || error.status === 400) {
      return (
        <EmptyState
          title="Incident not found"
          action={
            <Link to="/incidents" className="btn btn-secondary">
              Back to incidents
            </Link>
          }
        >
          It may have been deleted, or the link is wrong.
        </EmptyState>
      );
    }
    return <ErrorState error={error} onRetry={reload} />;
  }

  const incident = data.data;
  const isReporter = incident.reportedBy?._id === user._id;

  // Every mutation returns the full updated incident, so we just swap it in.
  const applyUpdate = (res) => setData(res);

  async function handleEdit(values) {
    const res = await api.updateIncident(incident._id, values);
    applyUpdate(res);
    setEditing(false);
  }

  async function handleDelete() {
    if (!window.confirm(`Delete "${incident.title}"? This cannot be undone.`)) return;
    try {
      await api.deleteIncident(incident._id);
      navigate('/incidents', { replace: true });
    } catch (err) {
      setActionError(describeError(err));
    }
  }

  return (
    <div className="page">
      <Link to="/incidents" className="back-link">
        ← All incidents
      </Link>

      <header className="detail-header">
        <p className="eyebrow">
          <span className="mono">{shortId(incident._id)}</span> ·{' '}
          <span className="mono">{incident.service}</span>
        </p>
        <h1>{incident.title}</h1>
        <div className="detail-meta">
          <SeverityBadge severity={incident.severity} withLabel />
          <StatusBadge status={incident.status} />
          <span className="muted">
            Reported by {incident.reportedBy?.name ?? 'a deleted user'} ·{' '}
            <time dateTime={incident.createdAt} title={formatDateTime(incident.createdAt)}>
              {timeAgo(incident.createdAt)}
            </time>
          </span>
          {!editing && (
            <span className="detail-actions">
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(true)}>
                Edit
              </button>
              {isReporter && (
                <button type="button" className="btn btn-ghost btn-sm btn-danger-text" onClick={handleDelete}>
                  Delete
                </button>
              )}
            </span>
          )}
        </div>
        <FormError message={actionError} />
      </header>

      <div className="detail-grid">
        <div className="detail-main">
          {editing ? (
            <section className="card">
              <h2 className="card-title">Edit incident</h2>
              <IncidentForm
                initialValues={{
                  title: incident.title,
                  service: incident.service,
                  severity: incident.severity,
                  description: incident.description,
                }}
                submitLabel="Save changes"
                onSubmit={handleEdit}
                onCancel={() => setEditing(false)}
              />
            </section>
          ) : (
            <section className="card">
              <h2 className="card-title">Impact</h2>
              <p className="description">{incident.description}</p>
            </section>
          )}

          <Timeline incident={incident} onChanged={applyUpdate} />
        </div>

        <aside className="detail-side">
          <StatusActions incident={incident} onChanged={applyUpdate} />

          <section className="card">
            <h2 className="card-title">Details</h2>
            <dl className="facts">
              <dt>Opened</dt>
              <dd>{formatDateTime(incident.createdAt)}</dd>
              {incident.resolvedAt ? (
                <>
                  <dt>Resolved</dt>
                  <dd>{formatDateTime(incident.resolvedAt)}</dd>
                  <dt>Time to resolve</dt>
                  <dd>{formatDuration(minutesBetween(incident.createdAt, incident.resolvedAt))}</dd>
                </>
              ) : (
                <>
                  <dt>Open for</dt>
                  <dd>{formatDuration(minutesBetween(incident.createdAt, Date.now()))}</dd>
                </>
              )}
              <dt>Updates</dt>
              <dd>{incident.timeline.length}</dd>
            </dl>
          </section>
        </aside>
      </div>
    </div>
  );
}
