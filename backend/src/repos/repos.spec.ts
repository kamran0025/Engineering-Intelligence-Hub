import type { GithubRepo } from '../github/github-repos.js';
import type { RepoSummaryDto } from './dto/repo-summary.dto.js';
import { filterRepos, repoAccess, toRepoSummary } from './repos.js';

function repo(fullName: string, description: string | null = null): GithubRepo {
  const [owner = '', name = ''] = fullName.split('/');
  return {
    githubId: fullName.length,
    owner,
    name,
    fullName,
    description,
    private: false,
    htmlUrl: `https://github.com/${fullName}`,
    defaultBranch: 'main',
    language: null,
    stargazersCount: 0,
    forksCount: 0,
    openIssuesCount: 0,
    permission: 'admin',
    pushedAt: null,
    updatedAt: '2026-12-01T00:00:00Z',
  };
}

describe('repoAccess', () => {
  it('owner when the repo is under the user (case-insensitive)', () => {
    expect(repoAccess('Kamran', 'kamran')).toBe('owner');
  });

  it("collaborator for anyone else's repo (a user or an organization)", () => {
    expect(repoAccess('alice', 'kamran')).toBe('collaborator');
    expect(repoAccess('acme', 'kamran')).toBe('collaborator');
  });
});

describe('toRepoSummary', () => {
  it('adds myAccess', () => {
    expect(toRepoSummary(repo('kamran/notes'), 'kamran').myAccess).toBe('owner');
    expect(toRepoSummary(repo('acme/api'), 'kamran').myAccess).toBe('collaborator');
  });
});

describe('filterRepos', () => {
  const repos: RepoSummaryDto[] = [
    toRepoSummary(repo('kamran/notes', 'Personal notes'), 'kamran'),
    toRepoSummary(repo('acme/api', 'Payments API'), 'kamran'),
    toRepoSummary(repo('alice/web'), 'kamran'),
  ];
  const names = (list: RepoSummaryDto[]) => list.map((r) => r.fullName);

  it('returns everything for type=all without q, in the same order', () => {
    expect(names(filterRepos(repos, { type: 'all' }))).toEqual(['kamran/notes', 'acme/api', 'alice/web']);
  });

  it('filters by access type', () => {
    expect(names(filterRepos(repos, { type: 'owner' }))).toEqual(['kamran/notes']);
    expect(names(filterRepos(repos, { type: 'collaborator' }))).toEqual(['acme/api', 'alice/web']);
  });

  it('matches q case-insensitively on the full name and the description', () => {
    expect(names(filterRepos(repos, { type: 'all', q: 'ACME/' }))).toEqual(['acme/api']);
    expect(names(filterRepos(repos, { type: 'all', q: 'payments' }))).toEqual(['acme/api']);
    expect(names(filterRepos(repos, { type: 'owner', q: 'payments' }))).toEqual([]);
  });
});
