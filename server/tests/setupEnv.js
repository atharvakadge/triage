// Runs before every test file (see "setupFiles" in package.json).
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-not-used-anywhere-else';
process.env.JWT_EXPIRES_IN = '1h';
