import { ApiStatusView } from '@/features/health/ApiStatusView';
import { useApiStatus } from '@/features/health/useApiStatus';

export function App() {
  const { status, retry } = useApiStatus();

  return (
    <main className="home">
      <h1>Engineering Intelligence Hub</h1>
      <p className="home__intro">
        Understand your projects faster: connect GitHub repositories, explore insights and ask an AI
        assistant.
      </p>
      <ApiStatusView status={status} onRetry={retry} />
    </main>
  );
}
