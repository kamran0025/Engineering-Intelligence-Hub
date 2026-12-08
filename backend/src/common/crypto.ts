import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_BYTES = 12;
const TAG_BYTES = 16;

/** AES-256-GCM. Output: base64 of iv (12 bytes) + auth tag (16 bytes) + ciphertext. Used for stored GitHub tokens. */
export function encrypt(plain: string, key: Buffer): string {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  const ciphertext = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString('base64');
}

/** Reverses `encrypt`. Throws if the payload was tampered with or the key is wrong. */
export function decrypt(payload: string, key: Buffer): string {
  const data = Buffer.from(payload, 'base64');
  if (data.length < IV_BYTES + TAG_BYTES) throw new Error('Encrypted payload is too short');
  const iv = data.subarray(0, IV_BYTES);
  const tag = data.subarray(IV_BYTES, IV_BYTES + TAG_BYTES);
  const decipher = createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data.subarray(IV_BYTES + TAG_BYTES)), decipher.final()]).toString(
    'utf8',
  );
}

/** SHA-256 hex digest. Refresh tokens are stored only as this hash. */
export function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

/** A random URL-safe string from `bytes` random bytes (refresh tokens, OAuth state). */
export function randomToken(bytes: number): string {
  return randomBytes(bytes).toString('base64url');
}
