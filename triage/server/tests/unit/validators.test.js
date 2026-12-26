const {
  createIncidentSchema,
  updateIncidentSchema,
  statusChangeSchema,
  listQuerySchema,
  idParamSchema,
} = require('../../src/validators/incident.schemas');
const { registerSchema } = require('../../src/validators/auth.schemas');

const validIncident = {
  title: 'Checkout API returning 502s',
  description: 'Card payments failing for about 20% of users',
  service: 'checkout-api',
  severity: 'SEV1',
};

const fieldsWithErrors = (result) => result.error.issues.map((issue) => issue.path.join('.'));

describe('createIncidentSchema', () => {
  it('trims text and lowercases the service name', () => {
    const parsed = createIncidentSchema.parse({
      ...validIncident,
      title: '  Checkout down  ',
      service: ' Checkout-API ',
    });
    expect(parsed.title).toBe('Checkout down');
    expect(parsed.service).toBe('checkout-api');
  });

  it.each(['checkout api', 'checkout--api', '-checkout', 'checkout!'])('rejects service "%s"', (service) => {
    const result = createIncidentSchema.safeParse({ ...validIncident, service });
    expect(result.success).toBe(false);
    expect(fieldsWithErrors(result)).toContain('service');
  });

  it('rejects an unknown severity with a helpful message', () => {
    const result = createIncidentSchema.safeParse({ ...validIncident, severity: 'urgent' });
    expect(result.success).toBe(false);
    expect(result.error.issues[0].message).toBe('Severity must be one of SEV1, SEV2, SEV3, SEV4');
  });

  it('reports every missing field at once', () => {
    const result = createIncidentSchema.safeParse({});
    expect(fieldsWithErrors(result).sort()).toEqual(['description', 'service', 'severity', 'title']);
  });
});

describe('updateIncidentSchema', () => {
  it('accepts a single field', () => {
    expect(updateIncidentSchema.parse({ severity: 'SEV2' })).toEqual({ severity: 'SEV2' });
  });

  it('rejects an empty update', () => {
    expect(updateIncidentSchema.safeParse({}).success).toBe(false);
  });
});

describe('statusChangeSchema', () => {
  it('requires a note to resolve', () => {
    const result = statusChangeSchema.safeParse({ status: 'resolved' });
    expect(result.success).toBe(false);
    expect(fieldsWithErrors(result)).toEqual(['note']);
  });

  it('does not accept a whitespace-only resolution note', () => {
    expect(statusChangeSchema.safeParse({ status: 'resolved', note: '   ' }).success).toBe(false);
  });

  it('allows other status changes without a note', () => {
    expect(statusChangeSchema.parse({ status: 'investigating' })).toEqual({ status: 'investigating' });
  });
});

describe('listQuerySchema', () => {
  it('applies defaults', () => {
    expect(listQuerySchema.parse({})).toEqual({ page: 1, limit: 10 });
  });

  it('turns query-string numbers into numbers', () => {
    expect(listQuerySchema.parse({ page: '3', limit: '20' })).toMatchObject({ page: 3, limit: 20 });
  });

  it('treats blank values as not provided', () => {
    expect(listQuerySchema.parse({ status: '', severity: '', q: '', page: '', limit: '' })).toEqual({
      page: 1,
      limit: 10,
    });
  });

  it('accepts "active" as a status filter', () => {
    expect(listQuerySchema.parse({ status: 'active' }).status).toBe('active');
  });

  it('caps the page size at 50', () => {
    expect(listQuerySchema.safeParse({ limit: '500' }).success).toBe(false);
  });
});

describe('idParamSchema', () => {
  it('accepts a Mongo ObjectId and rejects anything else', () => {
    expect(idParamSchema.safeParse({ id: '65f1c2a9e4b0a1b2c3d4e5f6' }).success).toBe(true);
    expect(idParamSchema.safeParse({ id: '123' }).success).toBe(false);
  });
});

describe('registerSchema', () => {
  it('normalises the email', () => {
    const parsed = registerSchema.parse({
      name: 'Asha',
      email: '  Asha@Example.COM ',
      password: 'password123',
    });
    expect(parsed.email).toBe('asha@example.com');
  });

  it('rejects short passwords', () => {
    const result = registerSchema.safeParse({ name: 'Asha', email: 'asha@example.com', password: 'short' });
    expect(fieldsWithErrors(result)).toEqual(['password']);
  });
});

describe('error messages', () => {
  it('says which field is missing or has the wrong type', () => {
    const missing = createIncidentSchema.safeParse({ ...validIncident, title: undefined });
    expect(missing.error.issues[0].message).toBe('Title is required');
    const wrongType = createIncidentSchema.safeParse({ ...validIncident, title: 42 });
    expect(wrongType.error.issues[0].message).toBe('Title must be text');
  });
});
