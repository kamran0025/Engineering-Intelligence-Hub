import type { UnknownAction } from '@reduxjs/toolkit';
import { makeStore } from '@/app/store';
import reducer, { type AuthState, selectAuthStatus, selectIsAuthenticated, sessionEnded } from './auth.slice';

/** The action RTK Query dispatches when the `getMe` query settles (only the fields the matchers read). */
function getMeAction(outcome: 'fulfilled' | 'rejected', payload?: unknown): UnknownAction {
  return {
    type: `api/executeQuery/${outcome}`,
    payload,
    meta: { arg: { endpointName: 'getMe', type: 'query' }, requestStatus: outcome, requestId: 'r1' },
  };
}

const checking: AuthState = { status: 'checking' };

describe('auth slice', () => {
  it('starts in "checking"', () => {
    expect(reducer(undefined, { type: 'init' })).toEqual(checking);
  });

  it('becomes authenticated when /me succeeds', () => {
    expect(reducer(checking, getMeAction('fulfilled', { id: 'u1' })).status).toBe('authenticated');
  });

  it('becomes unauthenticated when /me answers 401', () => {
    const unauthorized = { statusCode: 401, error: 'Unauthorized', message: 'Not authenticated' };
    expect(reducer(checking, getMeAction('rejected', unauthorized)).status).toBe('unauthenticated');
  });

  it('stays checking when the API is unreachable, so the page can offer Retry', () => {
    const network = { statusCode: 0, error: 'Network Error', message: "Can't reach the API." };
    expect(reducer(checking, getMeAction('rejected', network)).status).toBe('checking');
  });

  it('ignores other endpoints', () => {
    const other = { ...getMeAction('fulfilled'), meta: { arg: { endpointName: 'getHealth' } } };
    expect(reducer(checking, other).status).toBe('checking');
  });

  it('sessionEnded logs the user out', () => {
    expect(reducer({ status: 'authenticated' }, sessionEnded()).status).toBe('unauthenticated');
  });
});

describe('auth selectors (real store)', () => {
  it('read the session status', () => {
    const store = makeStore({ auth: { status: 'authenticated' } });
    expect(selectAuthStatus(store.getState())).toBe('authenticated');
    expect(selectIsAuthenticated(store.getState())).toBe(true);

    store.dispatch(sessionEnded());
    expect(selectIsAuthenticated(store.getState())).toBe(false);
  });

  it('never stores a token in Redux state', () => {
    const store = makeStore();
    expect(JSON.stringify(store.getState()).toLowerCase()).not.toContain('token');
  });
});
