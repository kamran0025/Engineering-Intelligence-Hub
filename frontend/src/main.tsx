import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { RouterProvider } from 'react-router';
import { api } from '@/app/api';
import { router } from '@/app/router';
import { makeStore } from '@/app/store';
import { sessionEnded } from '@/features/auth/auth.slice';
import { setupHttpInterceptors } from '@/lib/http';
import './index.css';

const store = makeStore();

// A refresh that fails ends the session: RequireAuth then redirects to /login?redirect=<current path>.
setupHttpInterceptors(() => {
  store.dispatch(sessionEnded());
  store.dispatch(api.util.resetApiState());
});

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element in index.html');

createRoot(root).render(
  <StrictMode>
    <Provider store={store}>
      <RouterProvider router={router} />
    </Provider>
  </StrictMode>,
);
