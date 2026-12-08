import { randomBytes } from 'node:crypto';
import { decrypt, encrypt, randomToken, sha256 } from './crypto.js';

const key = randomBytes(32);

describe('encrypt / decrypt (AES-256-GCM)', () => {
  it('round-trips a value', () => {
    expect(decrypt(encrypt('gho_example', key), key)).toBe('gho_example');
  });

  it('never returns the plain text and uses a fresh IV each time', () => {
    const a = encrypt('gho_example', key);
    const b = encrypt('gho_example', key);
    expect(a).not.toContain('gho_example');
    expect(a).not.toBe(b);
  });

  it('rejects a tampered payload', () => {
    const data = Buffer.from(encrypt('gho_example', key), 'base64');
    data[data.length - 1] ^= 0xff;
    expect(() => decrypt(data.toString('base64'), key)).toThrow();
  });

  it('rejects the wrong key', () => {
    expect(() => decrypt(encrypt('gho_example', key), randomBytes(32))).toThrow();
  });

  it('rejects a payload that is too short', () => {
    expect(() => decrypt('AAAA', key)).toThrow('too short');
  });
});

describe('sha256 / randomToken', () => {
  it('hashes deterministically', () => {
    expect(sha256('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });

  it('creates URL-safe random tokens of the requested size', () => {
    const token = randomToken(64);
    expect(Buffer.from(token, 'base64url')).toHaveLength(64);
    expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(randomToken(64)).not.toBe(token);
  });
});
