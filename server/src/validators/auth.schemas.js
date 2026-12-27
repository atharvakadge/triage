const { z } = require('zod');

const text = (label) =>
  z.string({
    error: (issue) => (issue.input === undefined ? `${label} is required` : `${label} must be text`),
  });

const email = text('Email').trim().toLowerCase().email('Enter a valid email address');

const registerSchema = z.object({
  name: text('Name')
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(60, 'Name must be at most 60 characters'),
  email,
  password: text('Password')
    .min(8, 'Password must be at least 8 characters')
    // bcrypt only looks at the first 72 bytes, so longer passwords give a false sense of security.
    .max(72, 'Password must be at most 72 characters'),
});

const loginSchema = z.object({
  email,
  password: text('Password').min(1, 'Password is required'),
});

module.exports = { registerSchema, loginSchema };
