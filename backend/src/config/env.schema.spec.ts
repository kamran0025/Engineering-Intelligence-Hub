import { parseDurationSeconds } from './duration.js';
import { validateEnv } from './env.schema.js';

const valid = {
  DATABASE_URL: 'postgresql://u:p@localhost:5433/db',
  GITHUB_CLIENT_ID: 'id',
  GITHUB_CLIENT_SECRET: 'secret',
  GITHUB_CALLBACK_URL: 'http://localhost:3000/api/v1/auth/github/callback',
  JWT_SECRET: 'x'.repeat(32),
  TOKEN_ENCRYPTION_KEY: Buffer.alloc(32, 1).toString('base64'),
};

describe('parseDurationSeconds', () => {
  it.each([
    ['900s', 900],
    ['15m', 900],
    ['12h', 43_200],
    ['7d', 604_800],
  ])('parses %s', (input, seconds) => {
    expect(parseDurationSeconds(input)).toBe(seconds);
  });

  it.each(['', '15', 'm', '0m', '-1d', '1w', '1.5h'])('rejects %j', (input) => {
    expect(parseDurationSeconds(input)).toBeNull();
  });
});

describe('validateEnv', () => {
  it('applies defaults and converts types', () => {
    const env = validateEnv({ ...valid, COOKIE_SECURE: 'true' });
    expect(env).toMatchObject({
      PORT: 3000,
      FRONTEND_URL: 'http://localhost:5173',
      JWT_ACCESS_TTL: 900,
      JWT_REFRESH_TTL: 604_800,
      COOKIE_SECURE: true,
      GITHUB_SCOPES: 'read:user user:email repo',
    });
  });

  it('names every missing or invalid variable', () => {
    expect(() =>
      validateEnv({ ...valid, GITHUB_CLIENT_ID: '', JWT_SECRET: 'short', JWT_ACCESS_TTL: '15' }),
    ).toThrow(/GITHUB_CLIENT_ID[\s\S]*JWT_SECRET[\s\S]*JWT_ACCESS_TTL/);
  });

  it('rejects an encryption key that is not 32 bytes', () => {
    expect(() =>
      validateEnv({ ...valid, TOKEN_ENCRYPTION_KEY: Buffer.alloc(16).toString('base64') }),
    ).toThrow(/TOKEN_ENCRYPTION_KEY/);
  });
});
