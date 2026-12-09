import { render, screen, within } from '@testing-library/react';
import type { RepoSummaryDto } from '@/types/api';
import { RepoCard } from './RepoCard';
import { ReposView } from './ReposView';

function repo(overrides: Partial<RepoSummaryDto> = {}): RepoSummaryDto {
  return {
    githubId: 1,
    owner: 'acme',
    name: 'api',
    fullName: 'acme/api',
    description: 'Payments API',
    private: false,
    htmlUrl: 'https://github.com/acme/api',
    defaultBranch: 'main',
    language: 'TypeScript',
    stargazersCount: 12,
    forksCount: 3,
    openIssuesCount: 4,
    myAccess: 'collaborator',
    permission: 'write',
    pushedAt: '2026-12-01T10:00:00Z',
    updatedAt: '2026-12-01T10:00:00Z',
    ...overrides,
  };
}

describe('RepoCard', () => {
  it('shows the repository, its stats, access and a GitHub link', () => {
    render(<RepoCard repo={repo()} />);
    expect(screen.getByText('api')).toBeInTheDocument();
    expect(screen.getByText('Payments API')).toBeInTheDocument();
    expect(screen.getByText('TypeScript')).toBeInTheDocument();
    expect(screen.getByText('Collaborator')).toHaveAttribute('title', 'Your GitHub role: Write');
    expect(screen.queryByText('Private')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /open on github/i })).toHaveAttribute(
      'href',
      'https://github.com/acme/api',
    );
  });

  it('marks private repositories and repositories you own', () => {
    render(<RepoCard repo={repo({ private: true, myAccess: 'owner', description: null })} />);
    expect(screen.getByText('Private')).toBeInTheDocument();
    expect(screen.getByText('Owner')).toBeInTheDocument();
    expect(screen.getByText('No description')).toBeInTheDocument();
  });
});

describe('ReposView', () => {
  it('lists the repositories', () => {
    render(
      <ReposView
        repos={[repo(), repo({ githubId: 2, name: 'web', fullName: 'acme/web' })]}
        filtered={false}
      />,
    );
    const list = screen.getByRole('list', { name: 'Repositories' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(2);
  });

  it('explains an empty account', () => {
    render(<ReposView repos={[]} filtered={false} />);
    expect(screen.getByText('No repositories yet')).toBeInTheDocument();
  });

  it('says nothing matches when a filter is applied', () => {
    render(<ReposView repos={[]} filtered />);
    expect(screen.getByText('No repositories match your search.')).toBeInTheDocument();
  });
});
