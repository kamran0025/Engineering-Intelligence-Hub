import { Link, NavLink, Outlet } from 'react-router';
import { cn } from '@/lib/utils';
import { UserMenu } from '@/features/auth/components/UserMenu';

/** Top bar + page content, for every page except Login. */
export function AppShell() {
  return (
    <div className="min-h-svh bg-muted/40">
      <header className="sticky top-0 z-10 border-b bg-background">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
          <div className="flex items-center gap-6">
            <Link to="/" className="font-semibold">
              Engineering Intelligence Hub
            </Link>
            <nav aria-label="Main">
              <NavLink
                to="/repos"
                className={({ isActive }) =>
                  cn('text-sm hover:text-foreground', isActive ? 'text-foreground' : 'text-muted-foreground')
                }
              >
                Repositories
              </NavLink>
            </nav>
          </div>
          <UserMenu />
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8">
        <Outlet />
      </main>
    </div>
  );
}
