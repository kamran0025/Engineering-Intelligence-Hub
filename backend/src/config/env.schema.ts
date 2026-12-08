import { z } from 'zod';
import { parseDurationSeconds } from './duration.js';

const duration = z
  .string()
  .refine((value) => parseDurationSeconds(value) !== null, 'must look like 15m, 12h or 7d')
  .transform((value) => parseDurationSeconds(value) as number);

const required = z.string().trim().min(1, 'is required');

/**
 * Every environment variable the API reads. Validated once at startup: a missing or invalid value stops the app
 * with a message naming the variable. Later steps add their variables here (Redis in Step 5, Gemini in Step 6).
 */
export const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(3000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  FRONTEND_URL: z.url().default('http://localhost:5173'),

  DATABASE_URL: required,
  DATABASE_URL_TEST: z.string().optional(), // e2e tests only

  GITHUB_CLIENT_ID: required,
  GITHUB_CLIENT_SECRET: required,
  GITHUB_CALLBACK_URL: z.url(),
  GITHUB_SCOPES: z.string().trim().default('read:user user:email repo'),

  JWT_SECRET: z.string().min(32, 'must be at least 32 characters'),
  JWT_ACCESS_TTL: duration.default(15 * 60),
  JWT_REFRESH_TTL: duration.default(7 * 86_400),
  COOKIE_SECURE: z.stringbool().default(false),
  TOKEN_ENCRYPTION_KEY: z
    .string()
    .refine((value) => Buffer.from(value, 'base64').length === 32, 'must be a base64-encoded 32-byte key'),
});

/** Validated config: TTLs are in seconds, COOKIE_SECURE is a boolean. */
export type Env = z.infer<typeof envSchema>;

/** Used by ConfigModule.forRoot({ validate }). Throws one error that lists every invalid variable. */
export function validateEnv(raw: Record<string, unknown>): Env {
  const result = envSchema.safeParse(raw);
  if (!result.success) {
    const problems = result.error.issues.map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`);
    throw new Error(`Invalid environment configuration (check backend/.env):\n${problems.join('\n')}`);
  }
  return result.data;
}
