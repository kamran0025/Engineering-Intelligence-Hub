import { KeyRound } from 'lucide-react';
import { GithubIcon } from '@/components/icons/GithubIcon';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';

interface GithubReauthStateProps {
  loginUrl: string;
  /** Called right before the browser leaves for GitHub (e.g. to remember where to come back to). */
  onLoginClick?: () => void;
}

/**
 * Shown instead of the generic error (with Retry) when GitHub rejected the user's stored token: Retry can't help,
 * logging in with GitHub again stores a fresh token. Presentational: everything comes in as props.
 */
export function GithubReauthState({ loginUrl, onLoginClick }: GithubReauthStateProps) {
  return (
    <Alert role="alert">
      <KeyRound aria-hidden="true" />
      <AlertTitle>Your GitHub access needs to be renewed</AlertTitle>
      <AlertDescription>
        <p>
          GitHub no longer accepts the access you gave this app. It may have been revoked in your GitHub
          settings or expired. Log in with GitHub again to continue. You will come back to this page.
        </p>
        <Button asChild size="sm" className="mt-2">
          <a href={loginUrl} onClick={onLoginClick}>
            <GithubIcon />
            Log in with GitHub again
          </a>
        </Button>
      </AlertDescription>
    </Alert>
  );
}
