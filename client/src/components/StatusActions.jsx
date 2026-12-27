import { useState } from 'react';
import { api, describeError } from '../api/client';
import { StatusBadge } from './Badges';
import { FormError } from './States';

const ACTION_LABELS = {
  investigating: 'Start investigating',
  monitoring: 'Move to monitoring',
  resolved: 'Resolve',
};

const actionLabel = (from, to) =>
  from === 'resolved' && to === 'investigating' ? 'Reopen' : ACTION_LABELS[to];

/**
 * Shows only the status changes the server says are allowed (incident.allowedTransitions).
 * Picking one opens a small form for an optional note (required when resolving).
 */
export default function StatusActions({ incident, onChanged }) {
  const [target, setTarget] = useState(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const isResolving = target === 'resolved';

  function cancel() {
    setTarget(null);
    setNote('');
    setError('');
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (isResolving && !note.trim()) {
      setError('Add a short resolution note: what was wrong and how it was fixed.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const res = await api.changeStatus(incident._id, { status: target, note: note.trim() || undefined });
      onChanged(res);
      cancel();
    } catch (err) {
      setError(describeError(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="card">
      <h2 className="card-title">Status</h2>
      <div className="status-current">
        <StatusBadge status={incident.status} />
      </div>

      {!target && (
        <div className="status-buttons">
          {incident.allowedTransitions.map((to) => (
            <button
              key={to}
              type="button"
              className={to === 'resolved' ? 'btn btn-success' : 'btn btn-secondary'}
              onClick={() => setTarget(to)}
            >
              {actionLabel(incident.status, to)}
            </button>
          ))}
        </div>
      )}

      {target && (
        <form className="form status-form" onSubmit={handleSubmit}>
          <FormError message={error} />
          <label htmlFor="status-note">
            {isResolving ? 'Resolution summary (required)' : 'Note for the timeline (optional)'}
          </label>
          <textarea
            id="status-note"
            rows={3}
            maxLength={1000}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={
              isResolving
                ? 'Root cause and the fix, e.g. "Missing index after v3.2 migration; added it."'
                : ''
            }
            autoFocus
          />
          <div className="form-actions">
            <button type="button" className="btn btn-ghost btn-sm" onClick={cancel} disabled={saving}>
              Cancel
            </button>
            <button
              type="submit"
              className={isResolving ? 'btn btn-success btn-sm' : 'btn btn-primary btn-sm'}
              disabled={saving}
            >
              {saving ? 'Saving…' : actionLabel(incident.status, target)}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
