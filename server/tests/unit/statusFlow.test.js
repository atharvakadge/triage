const { allowedNext, canTransition } = require('../../src/utils/statusFlow');

describe('status workflow', () => {
  it.each([
    ['open', 'investigating', true],
    ['open', 'resolved', true],
    ['open', 'monitoring', false],
    ['investigating', 'monitoring', true],
    ['investigating', 'open', false],
    ['monitoring', 'investigating', true],
    ['monitoring', 'resolved', true],
    ['resolved', 'investigating', true],
    ['resolved', 'open', false],
    ['resolved', 'monitoring', false],
  ])('%s -> %s allowed: %s', (from, to, expected) => {
    expect(canTransition(from, to)).toBe(expected);
  });

  it('never allows staying on the same status', () => {
    for (const status of ['open', 'investigating', 'monitoring', 'resolved']) {
      expect(canTransition(status, status)).toBe(false);
    }
  });

  it('returns an empty list for an unknown status', () => {
    expect(allowedNext('archived')).toEqual([]);
  });
});
