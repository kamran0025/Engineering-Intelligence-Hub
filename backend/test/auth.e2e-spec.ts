import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { decrypt } from '../src/common/crypto.js';
import { AppConfigService } from '../src/config/app-config.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import {
  cookieHeader,
  createTestApp,
  createTestUser,
  deleteTestUsers,
  parseSetCookies,
  sessionCookies,
} from './helpers/test-app.js';

const FRONTEND = 'http://localhost:5173';
const XHR = { 'X-Requested-With': 'XMLHttpRequest' };

describe('Auth & /me (e2e)', () => {
  let app: INestApplication;
  let http: App;

  beforeAll(async () => {
    app = await createTestApp();
    http = app.getHttpServer() as App;
  });

  afterAll(async () => {
    await deleteTestUsers(app);
    await app.close();
  });

  describe('GET /me', () => {
    it('401 with the standard error shape and a request id without a session', async () => {
      const res = await request(http).get('/api/v1/me').expect(401);
      expect(res.body).toEqual({
        statusCode: 401,
        error: 'Unauthorized',
        message: 'Not authenticated',
        details: null,
        requestId: res.headers['x-request-id'],
      });
    });

    it('401 with a tampered access token', async () => {
      const user = await createTestUser(app);
      const cookies = await sessionCookies(app, user);
      await request(http)
        .get('/api/v1/me')
        .set('Cookie', `access_token=${cookies.access_token}x`)
        .expect(401);
    });

    it('ignores an Authorization header (cookies only)', async () => {
      const user = await createTestUser(app);
      const { access_token } = await sessionCookies(app, user);
      await request(http).get('/api/v1/me').set('Authorization', `Bearer ${access_token}`).expect(401);
    });

    it('returns the profile with the access cookie and never a token', async () => {
      const user = await createTestUser(app);
      const cookies = await sessionCookies(app, user);
      const res = await request(http).get('/api/v1/me').set('Cookie', cookieHeader(cookies)).expect(200);

      expect(res.body).toEqual({
        id: user.id,
        username: user.username,
        name: user.name,
        email: null,
        avatarUrl: null,
        githubProfileUrl: `https://github.com/${user.username}`,
        githubConnected: true,
        githubScopes: ['read:user', 'user:email', 'repo'],
        lastLoginAt: user.lastLoginAt?.toISOString(),
        createdAt: user.createdAt.toISOString(),
      });
      expect(res.text.toLowerCase()).not.toContain('token');
    });
  });

  describe('GitHub token storage', () => {
    it('stores the GitHub token encrypted', async () => {
      const user = await createTestUser(app);
      const stored = await app.get(PrismaService).user.findUniqueOrThrow({ where: { id: user.id } });
      expect(stored.githubTokenEnc).not.toContain('e2e-github-token');
      expect(decrypt(stored.githubTokenEnc ?? '', app.get(AppConfigService).tokenEncryptionKey)).toMatch(
        /^e2e-github-token-/,
      );
    });
  });

  describe('CSRF', () => {
    it('403 on a POST without X-Requested-With', async () => {
      const res = await request(http).post('/api/v1/auth/logout').expect(403);
      expect(res.body).toMatchObject({ statusCode: 403, error: 'Forbidden', message: 'CSRF check failed' });
    });

    it('403 on a POST from a foreign Origin', async () => {
      await request(http).post('/api/v1/auth/logout').set(XHR).set('Origin', 'http://evil.test').expect(403);
    });

    it('allows a POST with the header from the frontend origin', async () => {
      await request(http).post('/api/v1/auth/logout').set(XHR).set('Origin', FRONTEND).expect(204);
    });
  });

  describe('POST /auth/refresh', () => {
    it('rotates both cookies, rejects the old refresh token, and revokes every session on reuse', async () => {
      const user = await createTestUser(app);
      const first = await sessionCookies(app, user);

      const rotated = await request(http)
        .post('/api/v1/auth/refresh')
        .set(XHR)
        .set('Cookie', `refresh_token=${first.refresh_token}`)
        .expect(204);
      expect(rotated.text).toBe('');
      const cookies = parseSetCookies(rotated.headers['set-cookie']);
      expect(cookies.access_token?.raw).toMatch(/HttpOnly/);
      expect(cookies.access_token?.raw).toMatch(/Path=\/api;/);
      expect(cookies.refresh_token?.raw).toMatch(/Path=\/api\/v1\/auth;/);
      expect(cookies.refresh_token?.raw).toMatch(/SameSite=Lax/);
      const second = cookies.refresh_token?.value ?? '';
      expect(second).not.toBe(first.refresh_token);

      // The new access cookie works.
      await request(http)
        .get('/api/v1/me')
        .set('Cookie', `access_token=${cookies.access_token?.value}`)
        .expect(200);

      // Reusing the old (revoked) refresh token fails and clears the cookies...
      const reuse = await request(http)
        .post('/api/v1/auth/refresh')
        .set(XHR)
        .set('Cookie', `refresh_token=${first.refresh_token}`)
        .expect(401);
      expect(parseSetCookies(reuse.headers['set-cookie']).refresh_token?.value).toBe('');

      // ...and revokes the newer session too.
      await request(http)
        .post('/api/v1/auth/refresh')
        .set(XHR)
        .set('Cookie', `refresh_token=${second}`)
        .expect(401);
    });

    it('401 without a refresh cookie', async () => {
      await request(http).post('/api/v1/auth/refresh').set(XHR).expect(401);
    });
  });

  describe('POST /auth/logout', () => {
    it('clears both cookies and revokes the refresh token', async () => {
      const user = await createTestUser(app);
      const cookies = await sessionCookies(app, user);

      const res = await request(http)
        .post('/api/v1/auth/logout')
        .set(XHR)
        .set('Cookie', cookieHeader(cookies))
        .expect(204);
      const cleared = parseSetCookies(res.headers['set-cookie']);
      expect(cleared.access_token?.value).toBe('');
      expect(cleared.refresh_token?.value).toBe('');
      expect(cleared.access_token?.raw).toMatch(/Expires=Thu, 01 Jan 1970/);

      await request(http)
        .post('/api/v1/auth/refresh')
        .set(XHR)
        .set('Cookie', `refresh_token=${cookies.refresh_token}`)
        .expect(401);
    });
  });

  describe('GitHub OAuth', () => {
    it('GET /auth/github redirects to GitHub with a state that matches the state cookie', async () => {
      const res = await request(http).get('/api/v1/auth/github').expect(302);
      const location = new URL(res.headers.location ?? '');
      expect(location.origin + location.pathname).toBe('https://github.com/login/oauth/authorize');
      expect(location.searchParams.get('scope')).toBe('read:user user:email repo');

      const state = parseSetCookies(res.headers['set-cookie']).oauth_state;
      expect(state?.raw).toMatch(/HttpOnly/);
      expect(location.searchParams.get('state')).toBe(state?.value);
    });

    it('a tampered state redirects to the login page with state_mismatch and no session', async () => {
      const res = await request(http)
        .get('/api/v1/auth/github/callback?code=abc&state=tampered')
        .set('Cookie', 'oauth_state=original')
        .expect(302);
      expect(res.headers.location).toBe(`${FRONTEND}/login?error=state_mismatch`);
      const cookies = parseSetCookies(res.headers['set-cookie']);
      expect(cookies.access_token).toBeUndefined();
      expect(cookies.oauth_state?.value).toBe('');
    });

    it('a missing state cookie is a state mismatch', async () => {
      const res = await request(http).get('/api/v1/auth/github/callback?code=abc&state=abc').expect(302);
      expect(res.headers.location).toBe(`${FRONTEND}/login?error=state_mismatch`);
    });

    it('a denied authorization redirects with access_denied', async () => {
      const res = await request(http)
        .get('/api/v1/auth/github/callback?error=access_denied&error_description=denied&state=s')
        .set('Cookie', 'oauth_state=s')
        .expect(302);
      expect(res.headers.location).toBe(`${FRONTEND}/login?error=access_denied`);
    });

    it("accepts GitHub's real callback query (with iss and unknown parameters) instead of a 400", async () => {
      const res = await request(http)
        .get(
          '/api/v1/auth/github/callback?code=abc&iss=https%3A%2F%2Fgithub.com%2Flogin%2Foauth&state=tampered&new=1',
        )
        .set('Cookie', 'oauth_state=original')
        .expect(302);
      expect(res.headers.location).toBe(`${FRONTEND}/login?error=state_mismatch`);
    });

    it('rejects a code from another issuer (RFC 9207) before calling GitHub', async () => {
      const res = await request(http)
        .get('/api/v1/auth/github/callback?code=abc&iss=https%3A%2F%2Fevil.test&state=s')
        .set('Cookie', 'oauth_state=s')
        .expect(302);
      expect(res.headers.location).toBe(`${FRONTEND}/login?error=github_error`);
      expect(parseSetCookies(res.headers['set-cookie']).access_token).toBeUndefined();
    });
  });
});
