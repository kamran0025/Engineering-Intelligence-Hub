import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomInt, randomUUID } from 'node:crypto';
import { AppModule } from '../../src/app.module.js';
import { configureApp } from '../../src/app.setup.js';
import { AuthCookieService, type CookieWriter } from '../../src/auth/auth-cookie.service.js';
import { TokenService } from '../../src/auth/token.service.js';
import type { User } from '../../src/generated/prisma/client.js';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { UsersService } from '../../src/users/users.service.js';

/** Every user the e2e tests create has this username prefix, so cleanup never touches anything else. */
export const TEST_USER_PREFIX = 'e2e-';

/** Boots the real AppModule with the same HTTP setup as main.ts. */
export async function createTestApp(): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication({ logger: ['error', 'warn'] });
  configureApp(app);
  await app.init();
  return app;
}

/** Creates a user through the real UsersService, as a GitHub login would (its GitHub token is a random string). */
export function createTestUser(app: INestApplication): Promise<User> {
  const suffix = randomUUID().slice(0, 8);
  return app.get(UsersService).upsertFromGithub(
    {
      githubId: randomInt(1_000_000_000, 2_000_000_000),
      username: `${TEST_USER_PREFIX}${suffix}`,
      name: `E2E ${suffix}`,
      email: null,
      avatarUrl: null,
    },
    `e2e-github-token-${suffix}`,
    ['read:user', 'user:email', 'repo'],
  );
}

/** Opens a session with the real TokenService and returns the cookies the real AuthCookieService would set. */
export async function sessionCookies(app: INestApplication, user: User): Promise<Record<string, string>> {
  const session = await app.get(TokenService).issueSession({ id: user.id, username: user.username });
  const jar: Record<string, string> = {};
  const writer: CookieWriter = {
    cookie: (name: string, value: string) => (jar[name] = value),
    clearCookie: (name: string) => delete jar[name],
  };
  app.get(AuthCookieService).setSession(writer, session);
  return jar;
}

/** `{ a: '1', b: '2' }` → `a=1; b=2` for a Cookie header. */
export function cookieHeader(cookies: Record<string, string>): string {
  return Object.entries(cookies)
    .map(([name, value]) => `${name}=${value}`)
    .join('; ');
}

/** Parses the Set-Cookie headers of a response into `{ name: { value, attributes } }`. */
export function parseSetCookies(
  setCookie: string[] | string | undefined,
): Record<string, { value: string; raw: string }> {
  const list = Array.isArray(setCookie) ? setCookie : setCookie ? [setCookie] : [];
  return Object.fromEntries(
    list.map((raw) => {
      const [pair = ''] = raw.split(';');
      const index = pair.indexOf('=');
      return [pair.slice(0, index), { value: pair.slice(index + 1), raw }];
    }),
  );
}

export async function deleteTestUsers(app: INestApplication): Promise<void> {
  await app.get(PrismaService).user.deleteMany({ where: { username: { startsWith: TEST_USER_PREFIX } } });
}
