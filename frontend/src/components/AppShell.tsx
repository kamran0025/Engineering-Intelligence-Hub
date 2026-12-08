import { Link, Outlet } from 'react-router';
import { UserMenu } from '@/features/auth/components/UserMenu';

/** Top bar + page content, for every page except Login. */
export function AppShell() {
  return (
    <div className="min-h-svh bg-muted/40">
      <header className="sticky top-0 z-10 border-b bg-background">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
          <Link to="/" className="font-semibold">
            Engineering Intelligence Hub
          </Link>
          <UserMenu />
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8">
        <Outlet />
      </main>
    </div>
  );
}
