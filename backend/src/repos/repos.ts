import type { GithubRepo } from '../github/github-repos.js';
import type { RepoType } from './dto/list-repos-query.dto.js';
import type { RepoAccess, RepoSummaryDto } from './dto/repo-summary.dto.js';

/**
 * How the user is on the repository: `owner` (under their account) or `collaborator` (someone else's repository they
 * were added to). GitHub doesn't say per repo why it was listed, so the owner decides.
 */
export function repoAccess(owner: string, username: string): RepoAccess {
  return owner.toLowerCase() === username.toLowerCase() ? 'owner' : 'collaborator';
}

/** The response item: GitHub's fields plus `myAccess`. */
export function toRepoSummary(repo: GithubRepo, username: string): RepoSummaryDto {
  return { ...repo, myAccess: repoAccess(repo.owner, username) };
}

/** Applies `?type=` and `?q=` (case-insensitive on owner/name and description). Keeps GitHub's order. */
export function filterRepos(
  repos: RepoSummaryDto[],
  filter: { q?: string; type: RepoType },
): RepoSummaryDto[] {
  const q = filter.q?.toLowerCase();
  return repos.filter(
    (repo) =>
      (filter.type === 'all' || repo.myAccess === filter.type) &&
      (!q ||
        repo.fullName.toLowerCase().includes(q) ||
        (repo.description?.toLowerCase().includes(q) ?? false)),
  );
}
