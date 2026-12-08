---
name: frontend-feature
description: Use when adding or changing a frontend page, route, component that loads data, Redux slice, RTK Query endpoint or any API call in the React app, to follow the Redux Toolkit, RTK Query and axios conventions.
---

# Frontend feature

## 1. Plan first
- Find the page/feature in `frontend/docs/FRONTEND_PLAN.md`.
- Pages are built in the same step as their API (see the `feature-slice` skill), typed with `src/types/api.ts` (from Step 2).
- Use only the libraries introduced so far (root `CLAUDE.md` → "Conventions by step"). Step 1 has no router, Redux or Tailwind.
- **No mock data anywhere**: no MSW, fixtures, hardcoded sample arrays or fake responses. Pages show their real
  loading/empty/error states.
- Decide what state the feature has:
  - Data from the backend → **RTK Query endpoint** (never a slice).
  - UI-only state shared across components or routes (selected repo, panel open) → **Redux slice**.
  - State used by one component only (an input value, a dialog's open flag) → `useState`.

## 2. Folder layout
```
src/features/<feature>/
  api.ts                 # api.injectEndpoints(...) + exported hooks
  <feature>.slice.ts     # optional: client-only state, actions, selectors
  routes/                # route components (one per page)
  components/            # feature-specific components
  <feature>.test.tsx
```
Shared: `src/app/` (store, typed hooks, base `api`), `src/lib/` (http, axios-base-query, api-error),
`src/components/` (UI, layout, states), `src/types/api.ts` (DTO types).

## 3. RTK Query endpoints (all server data)
```ts
// src/features/projects/api.ts
import { api } from '@/app/api';
import type { Paginated, ProjectDto, CreateProjectRequest, ListProjectsParams } from '@/types/api';

export const projectsApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getProjects: builder.query<Paginated<ProjectDto>, ListProjectsParams | void>({
      query: (params) => ({ url: '/projects', params }),
      providesTags: (result) => [
        { type: 'Project', id: 'LIST' },
        ...(result?.items.map((p) => ({ type: 'Project' as const, id: p.id })) ?? []),
      ],
    }),
    getProject: builder.query<ProjectDto, string>({
      query: (projectId) => ({ url: `/projects/${projectId}` }),
      providesTags: (_r, _e, id) => [{ type: 'Project', id }],
    }),
    createProject: builder.mutation<ProjectDto, CreateProjectRequest>({
      query: (body) => ({ url: '/projects', method: 'POST', data: body }),
      invalidatesTags: [{ type: 'Project', id: 'LIST' }],
    }),
  }),
});

export const { useGetProjectsQuery, useGetProjectQuery, useCreateProjectMutation } = projectsApi;
```
Rules:
- Always inject into the single `api` from `@/app/api`. Never call `createApi` again.
- Explicit generic types on every endpoint (`builder.query<Result, Arg>`), using types from `src/types/api.ts`.
- Request bodies go in `data` (axios), query strings in `params`. Never build query strings by hand.
- Tags: lists use `{ type, id: 'LIST' }`, items use `{ type, id }`. Mutations invalidate exactly what they change
  (e.g., adding a member → `Member` LIST for that project + `Project` id).
- GitHub-backed insights: `keepUnusedDataFor: 60`. Tag them `RepoInsight` with id `repoId`, and invalidate after a sync completes.
- **No polling or live updates in Phase 1.** Data refreshes on page load, through tag invalidation after mutations, and via
  a visible "Refresh" button that calls `refetch()`. Socket.IO comes in Phase 2.
- Use `transformResponse` only for light reshaping. Heavy derivation goes in memoized selectors or the component.
- Optimistic updates (`onQueryStarted` + `updateQueryData`) only where it clearly helps, such as deleting a conversation.

## 4. Redux slices (client-only state)
```ts
// src/features/project-details/project-details.slice.ts
const slice = createSlice({
  name: 'projectDetails',
  initialState: { selectedRepoByProject: {} as Record<string, string> },
  reducers: {
    repoSelected(state, action: PayloadAction<{ projectId: string; repoId: string }>) {
      state.selectedRepoByProject[action.payload.projectId] = action.payload.repoId;
    },
  },
});
export const { repoSelected } = slice.actions;
export const selectSelectedRepo = (state: RootState, projectId: string) =>
  state.projectDetails.selectedRepoByProject[projectId];
export default slice.reducer;
```
- Register the reducer in `src/app/store.ts`. Action names are past-tense events (`repoSelected`, `sessionEnded`).
- No API calls, side effects or non-serializable values (Dates, class instances, functions) in state.
- Selectors live in the slice file. Derived data uses `createSelector`.
- Use `useAppSelector` / `useAppDispatch` from `@/app/hooks`, never the untyped hooks.

## 5. HTTP rules (axios)
- Only `src/lib/http.ts` imports `axios`. RTK Query reaches it through `axiosBaseQuery`.
- Components and slices never import `http`. The only other users are `chat-transport.ts` (which uses `fetch` for streaming
  and `http` for its one refresh attempt) and the refresh logic inside `http.ts` itself.
- Auth is cookie-based: never add an `Authorization` header or read, store or pass a token anywhere.
  The instance already sends cookies and the `X-Requested-With` CSRF header.
- Errors arrive as `ApiError` in the hook's `error` field. Narrow with an `isApiError()` type guard.

## 6. UI rules
- Every data view handles **loading** (`isLoading` → skeleton), **empty**, and **error** (`error` → message + `refetch` button),
  using the shared components in `src/components/states/`. Show a subtle indicator when `isFetching` on refresh.
- A 404 `ApiError` on project routes renders the shared "Project not found or you don't have access" view.
- Owner-only controls render only when `myRole === 'OWNER'`.
- Mutations: `const [createProject, { isLoading }] = useCreateProjectMutation()`, then `await createProject(body).unwrap()`
  in a try/catch, with a success toast and the `ApiError.message` in the error toast. Map `details` to form field errors.
- Forms: react-hook-form + zod schema mirroring the backend DTO's validation (same max lengths/enums).
- Use shadcn/ui components and Tailwind tokens. No inline style objects, and no new UI libraries without an ADR.
- Accessibility: labels on inputs, `aria-*` on icon-only buttons, keyboard-operable dialogs and menus.

## 7. Tests (Jest + React Testing Library)
- Unit-test reducers, selectors, `ApiError` parsing and utilities with small inline inputs.
- Component tests render components with props (or a real store from `makeStore()`) and assert what the user sees
  (`screen.getByRole`, `user-event`).
- No tests that need API data, no MSW, no `jest.mock` of `http`/axios/fetch, no fake responses. Pages with API data are
  checked by the user with real data at the STOP.

## 8. Error state without an API
- With the backend stopped, every page must render its error state (message + Retry), never crash or go blank.
  Check this by running the app with the backend stopped.

## 9. Done means
- `npm run lint`, `npm run typecheck`, `npm run test` pass in `frontend/`.
- `grep -rn "from 'axios'" src` → only `src/lib/http.ts`.
- `grep -rn "createApi(" src` → only `src/app/api.ts`.
- No server data stored in slices. No tokens anywhere in frontend code.
