import { CircleDot, ExternalLink, GitFork, Lock, Star } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDate } from '@/lib/format';
import type { RepoSummaryDto } from '@/types/api';
import { ACCESS_LABELS, PERMISSION_LABELS } from '../repos';

/** One repository on the dashboard. The details page arrives in Step 4; until then it links to GitHub. */
export function RepoCard({ repo }: { repo: RepoSummaryDto }) {
  return (
    <Card className="h-full">
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <CardTitle className="min-w-0 leading-snug break-words">
            <span className="text-muted-foreground">{repo.owner}/</span>
            {repo.name}
          </CardTitle>
          <div className="flex shrink-0 gap-1.5">
            {repo.private && (
              <Badge variant="outline">
                <Lock aria-hidden="true" />
                Private
              </Badge>
            )}
            <Badge
              variant={repo.myAccess === 'owner' ? 'default' : 'secondary'}
              title={`Your GitHub role: ${PERMISSION_LABELS[repo.permission]}`}
            >
              {ACCESS_LABELS[repo.myAccess]}
            </Badge>
          </div>
        </div>
        <CardDescription className="line-clamp-2">{repo.description ?? 'No description'}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
        {repo.language && <span>{repo.language}</span>}
        <span className="inline-flex items-center gap-1" title="Stars">
          <Star aria-hidden="true" className="size-4" />
          <span className="sr-only">Stars:</span>
          {repo.stargazersCount}
        </span>
        <span className="inline-flex items-center gap-1" title="Forks">
          <GitFork aria-hidden="true" className="size-4" />
          <span className="sr-only">Forks:</span>
          {repo.forksCount}
        </span>
        <span className="inline-flex items-center gap-1" title="Open issues and pull requests">
          <CircleDot aria-hidden="true" className="size-4" />
          <span className="sr-only">Open issues and pull requests:</span>
          {repo.openIssuesCount}
        </span>
        <span>Pushed {formatDate(repo.pushedAt)}</span>
        <a
          href={repo.htmlUrl}
          target="_blank"
          rel="noreferrer"
          className="ml-auto inline-flex items-center gap-1 text-foreground underline-offset-4 hover:underline"
        >
          Open on GitHub
          <ExternalLink aria-hidden="true" className="size-3.5" />
          <span className="sr-only">(opens in a new tab)</span>
        </a>
      </CardContent>
    </Card>
  );
}

export function RepoGridSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading repositories" className="grid gap-4 sm:grid-cols-2">
      {[0, 1, 2, 3].map((key) => (
        <Card key={key}>
          <CardHeader>
            <Skeleton className="h-5 w-2/3" />
            <Skeleton className="h-4 w-full" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-4 w-1/2" />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
