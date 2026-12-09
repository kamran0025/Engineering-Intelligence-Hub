import { createBrowserRouter, Navigate } from 'react-router';
import { AppShell } from '@/components/AppShell';
import { NotFoundPage } from '@/components/NotFoundPage';
import { RouteErrorPage } from '@/components/RouteErrorPage';
import { RequireAuth } from '@/features/auth/components/RequireAuth';
import { AuthCallbackPage } from '@/features/auth/routes/AuthCallbackPage';
import { LoginPage } from '@/features/auth/routes/LoginPage';
import { ReposPage } from '@/features/repos/routes/ReposPage';
import { SettingsPage } from '@/features/settings/routes/SettingsPage';
import { DEFAULT_AUTHENTICATED_PATH } from '@/lib/redirect';
import { RootLayout } from './RootLayout';

export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    errorElement: <RouteErrorPage />,
    children: [
      { path: '/login', element: <LoginPage /> },
      { path: '/auth/callback', element: <AuthCallbackPage /> },
      {
        element: <RequireAuth />,
        children: [
          {
            element: <AppShell />,
            children: [
              { index: true, element: <Navigate to={DEFAULT_AUTHENTICATED_PATH} replace /> },
              { path: '/repos', element: <ReposPage /> },
              { path: '/settings', element: <SettingsPage /> },
            ],
          },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
