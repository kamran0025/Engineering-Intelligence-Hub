/** The repository fields the hub uses, mapped from GitHub's payload (never passed on raw). */
export interface GithubRepo {
  githubId: number;
  owner: string;
  name: string;
  fullName: string;
  description: string | null;
  private: boolean;
  htmlUrl: string;
  defaultBranch: string;
  language: string | null;
  stargazersCount: number;
  forksCount: number;
  openIssuesCount: number;
  permission: RepoPermission;
  pushedAt: string | null;
  updatedAt: string;
}

/** GitHub's repository roles, highest first. */
export const REPO_PERMISSIONS = ['admin', 'maintain', 'write', 'triage', 'read'] as const;
export type RepoPermission = (typeof REPO_PERMISSIONS)[number];

/** The part of GitHub's repository payload the mapper reads. */
export interface GithubRepoPayload {
  id: number;
  name: string;
  full_name: string;
  owner: { login: string };
  description: string | null;
  private: boolean;
  html_url: string;
  default_branch: string;
  language: string | null;
  stargazers_count: number;
  forks_count: number;
  open_issues_count: number;
  pushed_at: string | null;
  updated_at: string;
  permissions?: { admin?: boolean; maintain?: boolean; push?: boolean; triage?: boolean; pull?: boolean };
}

/** The highest role in GitHub's `permissions` flags (`push` is GitHub's name for write). */
export function toPermission(flags: GithubRepoPayload['permissions']): RepoPermission {
  if (flags?.admin) return 'admin';
  if (flags?.maintain) return 'maintain';
  if (flags?.push) return 'write';
  if (flags?.triage) return 'triage';
  return 'read';
}

export function toGithubRepo(payload: GithubRepoPayload): GithubRepo {
  return {
    githubId: payload.id,
    owner: payload.owner.login,
    name: payload.name,
    fullName: payload.full_name,
    description: payload.description,
    private: payload.private,
    htmlUrl: payload.html_url,
    defaultBranch: payload.default_branch,
    language: payload.language,
    stargazersCount: payload.stargazers_count,
    forksCount: payload.forks_count,
    openIssuesCount: payload.open_issues_count,
    permission: toPermission(payload.permissions),
    pushedAt: payload.pushed_at,
    updatedAt: payload.updated_at,
  };
}
