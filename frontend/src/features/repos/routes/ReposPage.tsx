import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router';
import { ErrorState } from '@/components/states/ErrorState';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { GithubReauthState } from '@/features/auth/components/GithubReauthState';
import { GITHUB_LOGIN_URL } from '@/features/auth/login';
import { getErrorMessage, isGithubReauthError } from '@/lib/api-error';
import { rememberPostLoginRedirect } from '@/lib/redirect';
import type { RepoType } from '@/types/api';
import { useGetReposQuery } from '../api';
import { RepoGridSkeleton } from '../components/RepoCard';
import { ReposView } from '../components/ReposView';
import {
  pageRange,
  parseReposSearch,
  REPO_SEARCH_MAX,
  REPO_TYPE_LABELS,
  REPOS_PAGE_SIZE,
  toReposSearch,
} from '../repos';

const SEARCH_DEBOUNCE_MS = 300;

/** `/repos`: the user's GitHub repositories (owner, collaborator). Search, type and page live in the URL. */
export function ReposPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const { q, type, page } = parseReposSearch(searchParams);
  const repos = useGetReposQuery({ q: q || undefined, type, page, pageSize: REPOS_PAGE_SIZE });

  // The input updates at once; the URL (and the request) follow after a short pause in typing.
  const [searchInput, setSearchInput] = useState(q);
  useEffect(() => {
    const next = searchInput.trim();
    if (next === q) return;
    const timer = setTimeout(
      () => setSearchParams(toReposSearch({ q: next, type, page: 1 })),
      SEARCH_DEBOUNCE_MS,
    );
    return () => clearTimeout(timer);
  }, [searchInput, q, type, setSearchParams]);

  const data = repos.data;
  const range = data ? pageRange(data.page, data.pageSize, data.total) : null;
  const goToPage = (next: number) => setSearchParams(toReposSearch({ q, type, page: next }));

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Repositories</h1>
        <p className="text-sm text-muted-foreground">
          Your GitHub repositories: ones you own and ones you were added to as a collaborator.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-sm">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            placeholder="Search repositories"
            aria-label="Search repositories by name or description"
            className="pl-8"
            maxLength={REPO_SEARCH_MAX}
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
          />
        </div>
        <Select
          value={type}
          onValueChange={(value) => setSearchParams(toReposSearch({ q, type: value as RepoType, page: 1 }))}
        >
          <SelectTrigger aria-label="Filter by your access" className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(REPO_TYPE_LABELS).map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {repos.isLoading && <RepoGridSkeleton />}
      {repos.error && !repos.isFetching && isGithubReauthError(repos.error) && (
        <GithubReauthState
          loginUrl={GITHUB_LOGIN_URL}
          onLoginClick={() => rememberPostLoginRedirect(location.pathname + location.search)}
        />
      )}
      {repos.error && !repos.isFetching && !isGithubReauthError(repos.error) && (
        <ErrorState
          title="Couldn't load your repositories"
          message={getErrorMessage(repos.error)}
          onRetry={() => void repos.refetch()}
          retrying={repos.isFetching}
        />
      )}
      {data && !repos.error && (
        <div className={repos.isFetching ? 'opacity-60 transition-opacity' : undefined}>
          <ReposView repos={data.items} filtered={q !== '' || type !== 'all'} />
        </div>
      )}

      {data && range && data.total > 0 && !repos.error && (
        <nav aria-label="Pages" className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <p className="text-muted-foreground">
            Showing {range.from}–{range.to} of {data.total}
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={!range.hasPrev || repos.isFetching}
              onClick={() => goToPage(page - 1)}
            >
              <ChevronLeft aria-hidden="true" />
              Previous
            </Button>
            <span className="text-muted-foreground">
              Page {data.page} of {range.pageCount}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={!range.hasNext || repos.isFetching}
              onClick={() => goToPage(page + 1)}
            >
              Next
              <ChevronRight aria-hidden="true" />
            </Button>
          </div>
        </nav>
      )}
    </div>
  );
}
