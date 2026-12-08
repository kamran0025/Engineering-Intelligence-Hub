import { createSlice } from '@reduxjs/toolkit';
import type { RootState } from '@/app/store';
import { isApiError } from '@/lib/api-error';
import { authApi } from './api';

/** Only the session status lives here: never a token, never the user (that's `useGetMeQuery`). */
export type AuthStatus = 'checking' | 'authenticated' | 'unauthenticated';

export interface AuthState {
  status: AuthStatus;
}

const initialState: AuthState = { status: 'checking' };

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    /** The session is over (logout, or a refresh that failed). */
    sessionEnded(state) {
      state.status = 'unauthenticated';
    },
  },
  extraReducers: (builder) => {
    builder
      .addMatcher(authApi.endpoints.getMe.matchFulfilled, (state) => {
        state.status = 'authenticated';
      })
      .addMatcher(authApi.endpoints.getMe.matchRejected, (state, action) => {
        // Only a 401 means "not logged in". A network error keeps the status, so the page can show Retry.
        if (isApiError(action.payload) && action.payload.statusCode === 401) state.status = 'unauthenticated';
      });
  },
});

export const { sessionEnded } = authSlice.actions;
export default authSlice.reducer;

export const selectAuthStatus = (state: RootState): AuthStatus => state.auth.status;
export const selectIsAuthenticated = (state: RootState): boolean => state.auth.status === 'authenticated';
