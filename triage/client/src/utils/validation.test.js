import { describe, expect, it } from 'vitest';
import { normalizeIncident, validateIncident, validateRegistration } from './validation';

const valid = {
  title: 'Checkout API returning 502s',
  service: 'checkout-api',
  severity: 'SEV1',
  description: 'Card payments failing for about 20% of users',
};

describe('validateIncident', () => {
  it('accepts a valid incident', () => {
    expect(validateIncident(valid)).toEqual({});
  });

  it('flags every invalid field', () => {
    const errors = validateIncident({
      title: 'abc',
      service: 'checkout api',
      severity: '',
      description: 'short',
    });
    expect(Object.keys(errors).sort()).toEqual(['description', 'service', 'severity', 'title']);
  });

  it('validates the service after trimming and lowercasing it', () => {
    expect(validateIncident({ ...valid, service: '  Checkout-API ' })).toEqual({});
    expect(normalizeIncident({ ...valid, service: '  Checkout-API ' }).service).toBe('checkout-api');
  });
});

describe('validateRegistration', () => {
  it('checks name, email and password length', () => {
    expect(validateRegistration({ name: 'A', email: 'nope', password: '123' })).toEqual({
      name: expect.any(String),
      email: expect.any(String),
      password: expect.any(String),
    });
    expect(
      validateRegistration({ name: 'Asha', email: 'asha@example.com', password: 'password123' })
    ).toEqual({});
  });
});
