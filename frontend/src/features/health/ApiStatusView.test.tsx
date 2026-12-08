import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiStatusView } from './ApiStatusView';

describe('ApiStatusView', () => {
  it('shows a checking message', () => {
    render(<ApiStatusView status={{ state: 'checking' }} onRetry={() => {}} />);
    expect(screen.getByRole('status')).toHaveTextContent('Checking the API…');
  });

  it('shows that the API is reachable', () => {
    render(<ApiStatusView status={{ state: 'reachable' }} onRetry={() => {}} />);
    expect(screen.getByRole('status')).toHaveTextContent('API reachable');
    expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
  });

  it('shows the error and retries on click', async () => {
    const onRetry = jest.fn();
    render(
      <ApiStatusView
        status={{ state: 'unreachable', message: "Can't reach the API. Is the backend running?" }}
        onRetry={onRetry}
      />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('API unreachable');
    expect(screen.getByRole('alert')).toHaveTextContent("Can't reach the API. Is the backend running?");

    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
