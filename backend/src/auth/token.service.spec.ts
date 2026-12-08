import { statesMatch } from './auth.service.js';
import { generateRefreshToken, hashRefreshToken, REFRESH_TOKEN_BYTES } from './token.service.js';

describe('refresh tokens', () => {
  it('are 64 random bytes, URL-safe, and unique', () => {
    const token = generateRefreshToken();
    expect(Buffer.from(token, 'base64url')).toHaveLength(REFRESH_TOKEN_BYTES);
    expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(generateRefreshToken()).not.toBe(token);
  });

  it('are stored as a SHA-256 hex hash, never as the token itself', () => {
    const token = generateRefreshToken();
    const hash = hashRefreshToken(token);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hash).not.toContain(token);
    expect(hashRefreshToken(token)).toBe(hash);
  });
});

describe('statesMatch (OAuth state check)', () => {
  it('accepts identical values', () => {
    expect(statesMatch('abc123', 'abc123')).toBe(true);
  });

  it('rejects a tampered, missing or different-length state', () => {
    expect(statesMatch('abc123', 'abc124')).toBe(false);
    expect(statesMatch('abc123', 'abc1234')).toBe(false);
    expect(statesMatch(undefined, 'abc123')).toBe(false);
    expect(statesMatch('abc123', undefined)).toBe(false);
    expect(statesMatch('', '')).toBe(false);
  });
});
