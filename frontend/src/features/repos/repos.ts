import type { ListReposParams, RepoAccess, RepoPermission, RepoType } from '@/types/api';

export const REPOS_PAGE_SIZE = 20;
/** The backend rejects longer searches. */
export const REPO_SEARCH_MAX = 100;

export const REPO_TYPE_LABELS: Record<RepoType, string> = {
  all: 'All',
  owner: 'Owner',
  collaborator: 'Collaborator',
};

export const ACCESS_LABELS: Record<RepoAccess, string> = {
  owner: 'Owner',
  collaborator: 'Collaborator',
};

export const PERMISSION_LABELS: Record<RepoPermission, string> = {
  admin: 'Admin',
  maintain: 'Maintain',
  write: 'Write',
  triage: 'Triage',
  read: 'Read',
};

function isRepoType(value: string | null): value is RepoType {
  return value !== null && value in REPO_TYPE_LABELS;
}

/** The `/repos` URL query (`?q=&type=&page=`) → API params. Bad values fall back to the defaults. */
export function parseReposSearch(search: URLSearchParams): Required<Omit<ListReposParams, 'pageSize'>> {
  const page = Number(search.get('page'));
  const type = search.get('type');
  return {
    q: (search.get('q') ?? '').trim().slice(0, REPO_SEARCH_MAX),
    type: isRepoType(type) ? type : 'all',
    page: Number.isInteger(page) && page > 0 ? page : 1,
  };
}

/** API params → the `/repos` URL query, leaving out defaults so the URL stays short. */
export function toReposSearch(params: { q: string; type: RepoType; page: number }): Record<string, string> {
  const search: Record<string, string> = {};
  if (params.q) search.q = params.q;
  if (params.type !== 'all') search.type = params.type;
  if (params.page > 1) search.page = String(params.page);
  return search;
}

/** "Showing 21–40 of 57" numbers for a page. `from` is 0 when the list is empty. */
export function pageRange(page: number, pageSize: number, total: number) {
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : Math.min((page - 1) * pageSize + 1, total);
  const to = Math.min(page * pageSize, total);
  return { from, to, pageCount, hasPrev: page > 1, hasNext: page < pageCount };
}
