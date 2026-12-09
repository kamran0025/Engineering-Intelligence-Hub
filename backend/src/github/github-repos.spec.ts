import { type GithubRepoPayload, toGithubRepo, toPermission } from './github-repos.js';

const payload: GithubRepoPayload = {
  id: 42,
  name: 'api',
  full_name: 'acme/api',
  owner: { login: 'acme' },
  description: 'The API',
  private: true,
  html_url: 'https://github.com/acme/api',
  default_branch: 'main',
  language: 'TypeScript',
  stargazers_count: 3,
  forks_count: 1,
  open_issues_count: 5,
  pushed_at: '2026-12-01T10:00:00Z',
  updated_at: '2026-12-02T10:00:00Z',
  permissions: { admin: false, maintain: false, push: true, triage: true, pull: true },
};

describe('toPermission', () => {
  it('picks the highest flag (push is "write")', () => {
    expect(toPermission({ admin: true, push: true, pull: true })).toBe('admin');
    expect(toPermission({ maintain: true, pull: true })).toBe('maintain');
    expect(toPermission({ push: true, pull: true })).toBe('write');
    expect(toPermission({ triage: true, pull: true })).toBe('triage');
    expect(toPermission({ pull: true })).toBe('read');
  });

  it('defaults to read when GitHub sends no flags', () => {
    expect(toPermission(undefined)).toBe('read');
  });
});

describe('toGithubRepo', () => {
  it('keeps only the fields the hub uses, in camelCase', () => {
    expect(toGithubRepo({ ...payload, extra: 'ignored' } as GithubRepoPayload)).toEqual({
      githubId: 42,
      owner: 'acme',
      name: 'api',
      fullName: 'acme/api',
      description: 'The API',
      private: true,
      htmlUrl: 'https://github.com/acme/api',
      defaultBranch: 'main',
      language: 'TypeScript',
      stargazersCount: 3,
      forksCount: 1,
      openIssuesCount: 5,
      permission: 'write',
      pushedAt: '2026-12-01T10:00:00Z',
      updatedAt: '2026-12-02T10:00:00Z',
    });
  });
});
