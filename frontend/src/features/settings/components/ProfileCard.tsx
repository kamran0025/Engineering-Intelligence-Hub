import { ExternalLink } from 'lucide-react';
import { UserAvatar } from '@/components/UserAvatar';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDate, formatDateTime } from '@/lib/format';
import type { MeDto } from '@/types/api';

/** The logged-in user's profile. Presentational. */
export function ProfileCard({ me }: { me: MeDto }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Profile</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-6 sm:flex-row sm:items-start">
        <UserAvatar username={me.username} avatarUrl={me.avatarUrl} className="size-20" />
        <dl className="grid flex-1 grid-cols-[max-content_1fr] gap-x-6 gap-y-2 text-sm">
          <dt className="text-muted-foreground">Name</dt>
          <dd>{me.name ?? '—'}</dd>
          <dt className="text-muted-foreground">Username</dt>
          <dd>@{me.username}</dd>
          <dt className="text-muted-foreground">Email</dt>
          <dd>{me.email ?? 'Not shared'}</dd>
          <dt className="text-muted-foreground">GitHub profile</dt>
          <dd>
            <a
              href={me.githubProfileUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 underline underline-offset-4"
            >
              {me.githubProfileUrl.replace('https://', '')}
              <ExternalLink aria-hidden="true" className="size-3" />
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          </dd>
          <dt className="text-muted-foreground">Member since</dt>
          <dd>{formatDate(me.createdAt)}</dd>
          <dt className="text-muted-foreground">Last login</dt>
          <dd>{formatDateTime(me.lastLoginAt)}</dd>
        </dl>
      </CardContent>
    </Card>
  );
}

export function ProfileCardSkeleton() {
  return (
    <Card aria-busy="true" aria-label="Loading profile">
      <CardHeader>
        <Skeleton className="h-5 w-24" />
      </CardHeader>
      <CardContent className="flex gap-6">
        <Skeleton className="size-20 rounded-full" />
        <div className="flex flex-1 flex-col gap-3">
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-4 w-1/3" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      </CardContent>
    </Card>
  );
}
