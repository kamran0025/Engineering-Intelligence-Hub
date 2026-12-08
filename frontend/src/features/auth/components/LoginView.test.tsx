import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { GITHUB_LOGIN_URL, loginErrorMessage } from '../login';
import { LoginView } from './LoginView';

describe('LoginView', () => {
  it('links the GitHub button to the backend login route', async () => {
    const onLoginClick = jest.fn((event?: unknown) => event);
    render(<LoginView loginUrl={GITHUB_LOGIN_URL} errorMessage={null} onLoginClick={onLoginClick} />);

    const link = screen.getByRole('link', { name: 'Continue with GitHub' });
    expect(link).toHaveAttribute('href', 'http://localhost:3000/api/v1/auth/github');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    // jsdom doesn't navigate; the click handler (which saves the redirect) still runs.
    await userEvent.click(link);
    expect(onLoginClick).toHaveBeenCalledTimes(1);
  });

  it('shows the three feature highlights', () => {
    render(<LoginView loginUrl={GITHUB_LOGIN_URL} errorMessage={null} />);
    expect(screen.getByText('Connect repositories')).toBeInTheDocument();
    expect(screen.getByText('Explore insights')).toBeInTheDocument();
    expect(screen.getByText('Ask the AI assistant')).toBeInTheDocument();
  });

  it('shows a friendly error message', () => {
    render(<LoginView loginUrl={GITHUB_LOGIN_URL} errorMessage={loginErrorMessage('access_denied')} />);
    expect(screen.getByRole('alert')).toHaveTextContent('You cancelled the GitHub authorization.');
  });
});

describe('loginErrorMessage', () => {
  it('maps every backend error code', () => {
    expect(loginErrorMessage('state_mismatch')).toMatch(/expired or was tampered with/);
    expect(loginErrorMessage('github_error')).toMatch(/GitHub could not complete/);
    expect(loginErrorMessage('server_error')).toMatch(/on our side/);
    expect(loginErrorMessage('callback_failed')).toMatch(/could not finish signing you in/);
  });

  it('has no message without an error, and a generic one for unknown codes', () => {
    expect(loginErrorMessage(null)).toBeNull();
    expect(loginErrorMessage('something_new')).toBe(loginErrorMessage('server_error'));
  });
});
