import type { User } from '../../generated/prisma/client.js';
import { splitScopes, toMeResponse } from './me.mapper.js';

const user: User = {
  id: '0b6c1f9e-2d3a-4c5b-8e7f-9a0b1c2d3e4f',
  githubId: 42,
  username: 'octo',
  name: 'Octo Cat',
  email: 'octo@example.com',
  avatarUrl: 'https://avatars.githubusercontent.com/u/42',
  githubTokenEnc: 'encrypted-value',
  githubScopes: 'read:user,user:email,repo',
  lastLoginAt: new Date('2026-12-08T10:00:00.000Z'),
  createdAt: new Date('2026-12-01T09:00:00.000Z'),
  updatedAt: new Date('2026-12-08T10:00:00.000Z'),
};

describe('toMeResponse', () => {
  it('maps the profile with ISO dates and a GitHub profile URL', () => {
    expect(toMeResponse(user)).toEqual({
      id: user.id,
      username: 'octo',
      name: 'Octo Cat',
      email: 'octo@example.com',
      avatarUrl: 'https://avatars.githubusercontent.com/u/42',
      githubProfileUrl: 'https://github.com/octo',
      githubConnected: true,
      githubScopes: ['read:user', 'user:email', 'repo'],
      lastLoginAt: '2026-12-08T10:00:00.000Z',
      createdAt: '2026-12-01T09:00:00.000Z',
    });
  });

  it('never exposes the encrypted token or GitHub id', () => {
    const json = JSON.stringify(toMeResponse(user));
    expect(json).not.toContain('encrypted-value');
    expect(json).not.toContain('githubTokenEnc');
    expect(json).not.toContain('githubId');
  });

  it('reports a user without a stored token as not connected', () => {
    expect(toMeResponse({ ...user, githubTokenEnc: null, lastLoginAt: null })).toMatchObject({
      githubConnected: false,
      lastLoginAt: null,
    });
  });
});

describe('splitScopes', () => {
  it('handles null and empty values', () => {
    expect(splitScopes(null)).toEqual([]);
    expect(splitScopes('')).toEqual([]);
  });
});
