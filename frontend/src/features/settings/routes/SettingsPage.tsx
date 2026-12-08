import { LogOut } from 'lucide-react';
import { useState } from 'react';
import { ErrorState } from '@/components/states/ErrorState';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useGetMeQuery } from '@/features/auth/api';
import { LogoutDialog } from '@/features/auth/components/LogoutDialog';
import { GITHUB_LOGIN_URL } from '@/features/auth/login';
import { getErrorMessage } from '@/lib/api-error';
import { rememberPostLoginRedirect } from '@/lib/redirect';
import { useGetGithubStatusQuery } from '../api';
import { GithubConnectionView } from '../components/GithubConnectionView';
import { ProfileCard, ProfileCardSkeleton } from '../components/ProfileCard';

/** `/settings`: profile, GitHub connection, logout. */
export function SettingsPage() {
  const me = useGetMeQuery();
  const githubStatus = useGetGithubStatusQuery();
  const [confirmOpen, setConfirmOpen] = useState(false);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Profile &amp; settings</h1>

      {me.isLoading && <ProfileCardSkeleton />}
      {me.error && (
        <ErrorState
          title="Couldn't load your profile"
          message={getErrorMessage(me.error)}
          onRetry={() => void me.refetch()}
          retrying={me.isFetching}
        />
      )}
      {me.data && <ProfileCard me={me.data} />}

      <GithubConnectionView
        status={githubStatus.data}
        isLoading={githubStatus.isFetching}
        errorMessage={githubStatus.error ? getErrorMessage(githubStatus.error) : null}
        onRetry={() => void githubStatus.refetch()}
        reconnectUrl={GITHUB_LOGIN_URL}
        onReconnect={() => rememberPostLoginRedirect('/settings')}
      />

      <Card>
        <CardHeader>
          <CardTitle>Session</CardTitle>
          <CardDescription>Log out of the hub on this browser.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="destructive" onClick={() => setConfirmOpen(true)}>
            <LogOut aria-hidden="true" />
            Log out
          </Button>
        </CardContent>
      </Card>
      <LogoutDialog open={confirmOpen} onOpenChange={setConfirmOpen} />
    </div>
  );
}
