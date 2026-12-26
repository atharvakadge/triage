import { useState } from 'react';
import { api, describeError } from '../api/client';
import { STATUS_LABELS } from '../utils/constants';
import { formatDateTime, timeAgo } from '../utils/format';
import { FormError } from './States';

function describeEntry(entry) {
  switch (entry.kind) {
    case 'created':
      return 'reported this incident';
    case 'status_change':
      return (
        <>
          moved it from <strong>{STATUS_LABELS[entry.from]}</strong> to{' '}
          <strong>{STATUS_LABELS[entry.to]}</strong>
        </>
      );
    case 'edited':
      return 'edited the incident';
    case 'note':
      return 'posted an update';
    default:
      return entry.kind;
  }
}

// The "created" entry's message ("Incident reported") would just repeat the headline.
const showMessage = (entry) => entry.message && entry.kind !== 'created';

function TimelineEntry({ entry }) {
  const dotClass = entry.kind === 'status_change' ? `dot dot-${entry.to}` : `dot dot-${entry.kind}`;
  return (
    <li className="timeline-entry">
      <span className={dotClass} aria-hidden="true" />
      <div className="timeline-body">
        <p className="timeline-head">
          <strong>{entry.author?.name ?? 'Deleted user'}</strong> {describeEntry(entry)}
          <time dateTime={entry.createdAt} title={formatDateTime(entry.createdAt)}>
            {timeAgo(entry.createdAt)}
          </time>
        </p>
        {showMessage(entry) && <p className="timeline-message">{entry.message}</p>}
      </div>
    </li>
  );
}

function AddUpdateForm({ incidentId, onChanged }) {
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    if (!message.trim()) {
      setError('Write something first.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const res = await api.addUpdate(incidentId, message.trim());
      onChanged(res);
      setMessage('');
    } catch (err) {
      setError(describeError(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="form timeline-form" onSubmit={handleSubmit}>
      <FormError message={error} />
      <label htmlFor="update-message" className="sr-only">
        Post an update
      </label>
      <textarea
        id="update-message"
        rows={2}
        maxLength={1000}
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        placeholder="Post an update: what you found, what you tried, what's next…"
      />
      <div className="form-actions">
        <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
          {saving ? 'Posting…' : 'Post update'}
        </button>
      </div>
    </form>
  );
}

export default function Timeline({ incident, onChanged }) {
  return (
    <section className="card">
      <h2 className="card-title">Timeline</h2>
      <ol className="timeline">
        {incident.timeline.map((entry) => (
          <TimelineEntry key={entry._id} entry={entry} />
        ))}
      </ol>
      <AddUpdateForm incidentId={incident._id} onChanged={onChanged} />
    </section>
  );
}
