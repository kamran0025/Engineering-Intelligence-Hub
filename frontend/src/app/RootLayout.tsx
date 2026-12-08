import { Outlet } from 'react-router';
import { useGetMeQuery } from '@/features/auth/api';

/** Runs the session check (`GET /me`, with one refresh attempt) once for the whole app. */
export function RootLayout() {
  useGetMeQuery();
  return <Outlet />;
}
