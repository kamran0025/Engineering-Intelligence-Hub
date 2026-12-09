import { FolderGit2, SearchX } from 'lucide-react';
import type { RepoSummaryDto } from '@/types/api';
import { RepoCard } from './RepoCard';

interface ReposViewProps {
  repos: RepoSummaryDto[];
  /** True when a search or type filter is applied, so "nothing found" means "no matches". */
  filtered: boolean;
}

/** The repository grid, with the "no repositories" and "no matches" states. Presentational. */
export function ReposView({ repos, filtered }: ReposViewProps) {
  if (repos.length === 0 && filtered) {
    return (
      <div className="flex flex-col items-center gap-2 py-16 text-center text-muted-foreground">
        <SearchX aria-hidden="true" className="size-8" />
        <p>No repositories match your search.</p>
      </div>
    );
  }

  if (repos.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed bg-background px-6 py-16 text-center">
        <FolderGit2 aria-hidden="true" className="size-8 text-muted-foreground" />
        <h2 className="text-lg font-medium">No repositories yet</h2>
        <p className="max-w-sm text-sm text-muted-foreground">
          Repositories you own or were added to as a collaborator show up here.
        </p>
      </div>
    );
  }

  return (
    <ul className="grid gap-4 sm:grid-cols-2" aria-label="Repositories">
      {repos.map((repo) => (
        <li key={repo.githubId}>
          <RepoCard repo={repo} />
        </li>
      ))}
    </ul>
  );
}
