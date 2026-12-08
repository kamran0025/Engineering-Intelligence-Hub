import { CircleAlert, FolderGit2, MessageSquareText, Sparkles } from 'lucide-react';
import type { ReactNode } from 'react';
import { GithubIcon } from '@/components/icons/GithubIcon';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

const HIGHLIGHTS = [
  {
    icon: FolderGit2,
    title: 'Connect repositories',
    text: 'Link your GitHub repositories to a project in a few clicks.',
  },
  {
    icon: Sparkles,
    title: 'Explore insights',
    text: 'See commits, pull requests, contributors, tech stack and structure in one place.',
  },
  {
    icon: MessageSquareText,
    title: 'Ask the AI assistant',
    text: 'Get answers about the codebase and docs, with links to the sources.',
  },
];

interface LoginViewProps {
  loginUrl: string;
  errorMessage: string | null;
  /** Called right before the browser leaves for GitHub. */
  onLoginClick?: () => void;
  /** The API status line. */
  footer?: ReactNode;
}

/** The login page's content. Presentational: everything comes in as props. */
export function LoginView({ loginUrl, errorMessage, onLoginClick, footer }: LoginViewProps) {
  return (
    <main className="flex min-h-svh items-center justify-center bg-muted/40 p-6">
      <Card className="w-full max-w-lg">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl">Engineering Intelligence Hub</CardTitle>
          <CardDescription>
            Understand your projects faster: connect GitHub repositories, explore insights and ask an AI
            assistant.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          {errorMessage && (
            <Alert variant="destructive" role="alert">
              <CircleAlert aria-hidden="true" />
              <AlertTitle>Login failed</AlertTitle>
              <AlertDescription>{errorMessage}</AlertDescription>
            </Alert>
          )}

          <ul className="flex flex-col gap-4">
            {HIGHLIGHTS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-3">
                <Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-primary" />
                <div>
                  <p className="font-medium">{title}</p>
                  <p className="text-sm text-muted-foreground">{text}</p>
                </div>
              </li>
            ))}
          </ul>

          <Button asChild size="lg" className="w-full">
            <a href={loginUrl} onClick={onLoginClick}>
              <GithubIcon />
              Continue with GitHub
            </a>
          </Button>

          {footer}
        </CardContent>
      </Card>
    </main>
  );
}
