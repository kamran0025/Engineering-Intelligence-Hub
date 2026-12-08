import { resolveRequestId } from './request-id.middleware.js';

describe('resolveRequestId', () => {
  it('reuses a sane incoming id', () => {
    expect(resolveRequestId('abc-123_x.y')).toBe('abc-123_x.y');
    expect(resolveRequestId(['first', 'second'])).toBe('first');
  });

  it('replaces a missing or unsafe id with a UUID', () => {
    const uuid = /^[0-9a-f-]{36}$/;
    expect(resolveRequestId(undefined)).toMatch(uuid);
    expect(resolveRequestId('has spaces\nand newlines')).toMatch(uuid);
    expect(resolveRequestId('x'.repeat(101))).toMatch(uuid);
  });
});
