import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { MeDto } from '@/types/api';
import { GithubConnectionView } from './GithubConnectionView';
import { ProfileCard } from './ProfileCard';

const me: MeDto = {
  id: '0b6c1f9e-2d3a-4c5b-8e7f-9a0b1c2d3e4f',
  username: 'octo',
  name: 'Octo Cat',
  email: null,
  avatarUrl: null,
  githubProfileUrl: 'https://github.com/octo',
  githubConnected: true,
  githubScopes: ['read:user'],
  lastLoginAt: null,
  createdAt: '2026-12-01T12:00:00.000Z',
};

const viewProps = { isLoading: false, errorMessage: null, onRetry: () => {}, reconnectUrl: '/reconnect' };

describe('ProfileCard', () => {
  it('shows the profile fields', () => {
    render(<ProfileCard me={me} />);
    expect(screen.getByText('Octo Cat')).toBeInTheDocument();
    expect(screen.getByText('@octo')).toBeInTheDocument();
    expect(screen.getByText('Not shared')).toBeInTheDocument();
    expect(screen.getByText('Dec 1, 2026')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /github\.com\/octo/ })).toHaveAttribute(
      'href',
      'https://github.com/octo',
    );
  });
});

describe('GithubConnectionView', () => {
  it('shows a connected token with its scopes and rate limit', () => {
    render(
      <GithubConnectionView
        {...viewProps}
        status={{ connected: true, scopes: ['repo', 'read:user'], rateLimitRemaining: 4990 }}
      />,
    );
    expect(screen.getByText('Connected')).toBeInTheDocument();
    expect(screen.getByText('repo')).toBeInTheDocument();
    expect(screen.getByText('4990 requests this hour')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Reconnect GitHub' })).toHaveAttribute('href', '/reconnect');
  });

  it('asks to reconnect when the token is invalid', () => {
    render(
      <GithubConnectionView
        {...viewProps}
        status={{ connected: false, scopes: [], rateLimitRemaining: null }}
      />,
    );
    expect(screen.getByText('Token invalid — reconnect GitHub')).toBeInTheDocument();
  });

  it('shows the error with a Retry button', async () => {
    const onRetry = jest.fn();
    render(
      <GithubConnectionView
        {...viewProps}
        status={undefined}
        errorMessage="GitHub is unavailable"
        onRetry={onRetry}
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('GitHub is unavailable');
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('shows a loading skeleton', () => {
    render(<GithubConnectionView {...viewProps} status={undefined} isLoading />);
    expect(screen.getByLabelText('Checking GitHub connection')).toBeInTheDocument();
  });
});
