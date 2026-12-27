import { describe, expect, it } from 'vitest';
import { formatDuration, initials, shortId, timeAgo } from './format';

describe('timeAgo', () => {
  const now = new Date('2026-01-10T12:00:00Z').getTime();
  const ago = (ms) => new Date(now - ms);

  it.each([
    [10 * 1000, 'just now'],
    [5 * 60 * 1000, '5m ago'],
    [59.8 * 60 * 1000, '1h ago'],
    [3 * 60 * 60 * 1000, '3h ago'],
    [2 * 24 * 60 * 60 * 1000, '2d ago'],
  ])('%i ms ago -> %s', (ms, expected) => {
    expect(timeAgo(ago(ms), now)).toBe(expected);
  });
});

describe('formatDuration', () => {
  it.each([
    [null, '—'],
    [0, '0m'],
    [45, '45m'],
    [60, '1h'],
    [135, '2h 15m'],
    [1440, '1d'],
    [1500, '1d 1h'],
  ])('%s minutes -> %s', (minutes, expected) => {
    expect(formatDuration(minutes)).toBe(expected);
  });
});

describe('shortId and initials', () => {
  it('builds a readable incident reference', () => {
    expect(shortId('65f1c2a9e4b0a1b2c3d4e5f6')).toBe('INC-D4E5F6');
  });

  it('takes up to two initials', () => {
    expect(initials('Riya Mehta Shah')).toBe('RM');
    expect(initials('demo')).toBe('D');
  });
});
