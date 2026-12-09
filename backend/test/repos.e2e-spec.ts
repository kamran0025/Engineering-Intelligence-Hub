import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import {
  cookieHeader,
  createTestApp,
  createTestUser,
  deleteTestUsers,
  sessionCookies,
} from './helpers/test-app.js';

// The happy path reads real GitHub data with the user's own token, so it is checked by the user at the STOP.
// These tests cover what happens before any GitHub call: authentication and query validation.
describe('GET /repos (e2e)', () => {
  let app: INestApplication;
  let http: App;
  let cookie: string;

  beforeAll(async () => {
    app = await createTestApp();
    http = app.getHttpServer() as App;
    const user = await createTestUser(app);
    cookie = cookieHeader(await sessionCookies(app, user));
  });

  afterAll(async () => {
    await deleteTestUsers(app);
    await app.close();
  });

  it('401 without a session', async () => {
    const res = await request(http).get('/api/v1/repos').expect(401);
    expect(res.body).toMatchObject({ statusCode: 401, message: 'Not authenticated' });
  });

  it.each([
    ['pageSize over 100', 'pageSize=101', 'pageSize'],
    ['page 0', 'page=0', 'page'],
    ['an unknown type', 'type=everything', 'type'],
    ['a q longer than 100 characters', `q=${'a'.repeat(101)}`, 'q'],
    ['an unknown parameter', 'sort=stars', 'sort'],
  ])('400 for %s', async (_name, query, field) => {
    const res = await request(http).get(`/api/v1/repos?${query}`).set('Cookie', cookie).expect(400);
    expect(res.body).toMatchObject({ statusCode: 400, message: 'Validation failed' });
    expect(JSON.stringify((res.body as { details: unknown }).details)).toContain(field);
  });
});
