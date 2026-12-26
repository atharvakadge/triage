import { useState } from 'react';
import { fieldErrorsFrom } from '../api/client';
import { SEVERITIES, SEVERITY_INFO } from '../utils/constants';
import { normalizeIncident, validateIncident } from '../utils/validation';
import { FormError } from './States';

const EMPTY = { title: '', service: '', severity: 'SEV3', description: '' };

/**
 * Used for both "Report incident" and "Edit incident".
 * `onSubmit` receives cleaned values and may throw an ApiError;
 * server-side field errors are shown under the matching inputs.
 */
export default function IncidentForm({ initialValues = EMPTY, submitLabel, onSubmit, onCancel }) {
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const setField = (field) => (event) => {
    const { value } = event.target;
    setValues((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors(({ [field]: _removed, ...rest }) => rest);
  };

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError('');

    const clientErrors = validateIncident(values);
    if (Object.keys(clientErrors).length > 0) {
      setErrors(clientErrors);
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(normalizeIncident(values));
    } catch (error) {
      const serverFieldErrors = fieldErrorsFrom(error);
      setErrors(serverFieldErrors);
      setFormError(
        Object.keys(serverFieldErrors).length ? 'Please fix the highlighted fields.' : error.message
      );
      setSubmitting(false);
    }
  }

  const fieldProps = (field) => ({
    id: `incident-${field}`,
    value: values[field],
    onChange: setField(field),
    'aria-invalid': Boolean(errors[field]),
    'aria-describedby': errors[field] ? `incident-${field}-error` : undefined,
  });

  const fieldError = (field) =>
    errors[field] && (
      <p className="field-error" id={`incident-${field}-error`}>
        {errors[field]}
      </p>
    );

  return (
    <form className="form" onSubmit={handleSubmit} noValidate>
      <FormError message={formError} />

      <div className="field">
        <label htmlFor="incident-title">What's going wrong?</label>
        <input
          {...fieldProps('title')}
          placeholder="Checkout API returning 502s for card payments"
          maxLength={120}
        />
        {fieldError('title')}
      </div>

      <div className="field-row">
        <div className="field">
          <label htmlFor="incident-service">Affected service</label>
          <input
            {...fieldProps('service')}
            placeholder="checkout-api"
            className="mono"
            autoCapitalize="none"
          />
          {fieldError('service') || <p className="field-hint">Lowercase slug, e.g. orders-db</p>}
        </div>

        <div className="field">
          <label htmlFor="incident-severity">Severity</label>
          <select {...fieldProps('severity')}>
            {SEVERITIES.map((severity) => (
              <option key={severity} value={severity}>
                {severity} · {SEVERITY_INFO[severity].label}
              </option>
            ))}
          </select>
          {fieldError('severity') || <p className="field-hint">{SEVERITY_INFO[values.severity]?.help}</p>}
        </div>
      </div>

      <div className="field">
        <label htmlFor="incident-description">Impact and details</label>
        <textarea
          {...fieldProps('description')}
          rows={5}
          maxLength={2000}
          placeholder="Who is affected, since when, and anything you've noticed so far."
        />
        {fieldError('description')}
      </div>

      <div className="form-actions">
        {onCancel && (
          <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={submitting}>
            Cancel
          </button>
        )}
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? 'Saving…' : submitLabel}
        </button>
      </div>
    </form>
  );
}
