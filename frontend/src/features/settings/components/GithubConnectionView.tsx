import { ShieldAlert, ShieldCheck } from 'lucide-react';
import { GithubIcon } from '@/components/icons/GithubIcon';
import { ErrorState } from '@/components/states/ErrorState';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import type { GithubStatusDto } from '@/types/api';

interface GithubConnectionViewProps {
  status: GithubStatusDto | undefined;
  isLoading: boolean;
  /** Error message when `/me/github-status` failed. */
  errorMessage: string | null;
  onRetry: () => void;
  reconnectUrl: string;
  onReconnect?: () => void;
}

/** The "Connected account" card on Settings. Presentational. */
export function GithubConnectionView({
  status,
  isLoading,
  errorMessage,
  onRetry,
  reconnectUrl,
  onReconnect,
}: GithubConnectionViewProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <GithubIcon className="size-5" />
          Connected account
        </CardTitle>
        <CardDescription>The GitHub authorization the hub uses to read your repositories.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {isLoading && (
          <div aria-busy="true" aria-label="Checking GitHub connection" className="flex flex-col gap-3">
            <Skeleton className="h-6 w-28" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        )}

        {!isLoading && errorMessage && (
          <ErrorState title="Couldn't check GitHub" message={errorMessage} onRetry={onRetry} />
        )}

        {!isLoading && !errorMessage && status && (
          <>
            {status.connected ? (
              <Badge className="w-fit">
                <ShieldCheck aria-hidden="true" />
                Connected
              </Badge>
            ) : (
              <Badge variant="destructive" className="w-fit">
                <ShieldAlert aria-hidden="true" />
                Token invalid — reconnect GitHub
              </Badge>
            )}
            <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-2 text-sm">
              <dt className="text-muted-foreground">Granted scopes</dt>
              <dd className="flex flex-wrap gap-1">
                {status.scopes.length > 0
                  ? status.scopes.map((scope) => (
                      <Badge key={scope} variant="secondary">
                        {scope}
                      </Badge>
                    ))
                  : '—'}
              </dd>
              <dt className="text-muted-foreground">API rate limit left</dt>
              <dd>
                {status.rateLimitRemaining === null ? '—' : `${status.rateLimitRemaining} requests this hour`}
              </dd>
            </dl>
          </>
        )}

        <Button asChild variant="outline" className="w-fit">
          <a href={reconnectUrl} onClick={onReconnect}>
            <GithubIcon />
            Reconnect GitHub
          </a>
        </Button>
      </CardContent>
    </Card>
  );
}
