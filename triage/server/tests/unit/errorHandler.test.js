const { z } = require('zod');
const jwt = require('jsonwebtoken');
const errorHandler = require('../../src/middleware/errorHandler');
const AppError = require('../../src/utils/AppError');
const { env } = require('../../src/config/env');

const { toHttpError } = errorHandler;

function mockResponse() {
  const res = {};
  res.status = jest.fn(() => res);
  res.json = jest.fn(() => res);
  return res;
}

describe('toHttpError', () => {
  it('maps a Zod validation error to 400 with field details', () => {
    const { error } = z.object({ title: z.string({ error: 'Title is required' }) }).safeParse({});
    const result = toHttpError(error);
    expect(result.status).toBe(400);
    expect(result.details).toEqual([{ field: 'title', message: 'Title is required' }]);
  });

  it('keeps the status and message of an AppError', () => {
    expect(toHttpError(new AppError(403, 'Not yours'))).toMatchObject({ status: 403, message: 'Not yours' });
  });

  it('maps an invalid ObjectId (CastError) to 400', () => {
    expect(toHttpError({ name: 'CastError', path: '_id' })).toMatchObject({ status: 400 });
  });

  it('maps a duplicate key error to 409', () => {
    expect(toHttpError({ code: 11000, keyValue: { email: 'a@b.com' } })).toEqual({
      status: 409,
      message: 'email already exists',
    });
  });

  it('maps JWT errors to 401', () => {
    expect(toHttpError(new jwt.JsonWebTokenError('invalid signature')).status).toBe(401);
    expect(toHttpError(new jwt.TokenExpiredError('jwt expired', new Date())).status).toBe(401);
  });

  it('treats anything unknown as a 500', () => {
    expect(toHttpError(new Error('boom')).status).toBe(500);
  });
});

describe('errorHandler', () => {
  const req = { method: 'GET', originalUrl: '/api/test' };
  const originalNodeEnv = env.nodeEnv;

  beforeEach(() => jest.spyOn(console, 'error').mockImplementation(() => {}));
  afterEach(() => {
    env.nodeEnv = originalNodeEnv;
    jest.restoreAllMocks();
  });

  it('sends a consistent JSON error shape', () => {
    const res = mockResponse();
    errorHandler(new AppError(404, 'Incident not found'), req, res, () => {});
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ error: { message: 'Incident not found' } });
  });

  it('hides internal error messages in production', () => {
    env.nodeEnv = 'production';
    const res = mockResponse();
    errorHandler(new Error('connection string leaked here'), req, res, () => {});
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ error: { message: 'Internal server error' } });
  });
});
