import { SERVICE_SLUG, SEVERITIES } from './constants';

/*
 * Client-side checks mirror the server's rules so users get instant feedback.
 * The server still validates everything: these checks are a convenience, not security.
 */

export function normalizeIncident(values) {
  return {
    title: values.title.trim(),
    service: values.service.trim().toLowerCase(),
    severity: values.severity,
    description: values.description.trim(),
  };
}

export function validateIncident(values) {
  const { title, service, severity, description } = normalizeIncident(values);
  const errors = {};

  if (title.length < 5) errors.title = 'Title must be at least 5 characters';
  else if (title.length > 120) errors.title = 'Title must be at most 120 characters';

  if (!service) errors.service = 'Which service is affected?';
  else if (service.length > 50) errors.service = 'Service must be at most 50 characters';
  else if (!SERVICE_SLUG.test(service)) errors.service = 'Use a service slug like checkout-api';

  if (!SEVERITIES.includes(severity)) errors.severity = 'Pick a severity';

  if (description.length < 10) errors.description = 'Describe the impact in at least 10 characters';
  else if (description.length > 2000) errors.description = 'Description must be at most 2000 characters';

  return errors;
}

export function validateRegistration({ name, email, password }) {
  const errors = {};
  if (name.trim().length < 2) errors.name = 'Name must be at least 2 characters';
  if (!/^\S+@\S+\.\S+$/.test(email.trim())) errors.email = 'Enter a valid email address';
  if (password.length < 8) errors.password = 'Password must be at least 8 characters';
  return errors;
}
