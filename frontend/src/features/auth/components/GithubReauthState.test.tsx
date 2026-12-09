import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { GITHUB_LOGIN_URL } from '../login';
import { GithubReauthState } from './GithubReauthState';

describe('GithubReauthState', () => {
  it('explains the problem and links to the GitHub login instead of offering Retry', async () => {
    const onLoginClick = jest.fn();
    render(<GithubReauthState loginUrl={GITHUB_LOGIN_URL} onLoginClick={onLoginClick} />);

    expect(screen.getByRole('alert')).toHaveTextContent('Your GitHub access needs to be renewed');
    const link = screen.getByRole('link', { name: 'Log in with GitHub again' });
    expect(link).toHaveAttribute('href', GITHUB_LOGIN_URL);
    expect(screen.queryByRole('button', { name: /retry/i })).not.toBeInTheDocument();

    link.addEventListener('click', (event) => event.preventDefault()); // jsdom can't navigate
    await userEvent.click(link);
    expect(onLoginClick).toHaveBeenCalledTimes(1);
  });
});
