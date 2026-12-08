import { Navigate, useSearchParams } from 'react-router';
import { useAppSelector } from '@/app/hooks';
import { ApiStatusLine } from '@/features/health/ApiStatusLine';
import { DEFAULT_AUTHENTICATED_PATH, rememberPostLoginRedirect, safeRedirectPath } from '@/lib/redirect';
import { selectIsAuthenticated } from '../auth.slice';
import { LoginView } from '../components/LoginView';
import { GITHUB_LOGIN_URL, loginErrorMessage } from '../login';

export function LoginPage() {
  const [params] = useSearchParams();
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const redirect = safeRedirectPath(params.get('redirect'));

  if (isAuthenticated) return <Navigate to={redirect ?? DEFAULT_AUTHENTICATED_PATH} replace />;

  return (
    <LoginView
      loginUrl={GITHUB_LOGIN_URL}
      errorMessage={loginErrorMessage(params.get('error'))}
      onLoginClick={() => rememberPostLoginRedirect(redirect)}
      footer={<ApiStatusLine />}
    />
  );
}
