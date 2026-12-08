# Frontend Plan — Phase 1 (MVP)

Rules, stack and auth flow are in `frontend/CLAUDE.md`. Each frontend iteration (F0–F5) is part of one build step
in the root `CLAUDE.md`, built together with its backend iteration, with **no mock data**. Follow the `feature-slice` skill:
build the step in both apps → STOP for the user's check. Each iteration adds only the libraries it needs.
The endpoints listed per page are the contract between the apps.
"Done when" items are checked by the user at the STOP with real data and their two GitHub accounts (A and B).

## Pages

| #   | Page               | Route                                                   | Backend endpoints                                                      |
| --- | ------------------ | ------------------------------------------------------- | ---------------------------------------------------------------------- |
| 1   | Login              | `/login` (+ `/auth/callback`)                           | `GET /auth/github` (browser redirect), `GET /me`, `POST /auth/refresh` |
| 2   | Projects Dashboard | `/projects`                                             | `GET /projects`, `POST /projects`                                      |
| 3   | Project Details    | `/projects/:projectId`                                  | `GET /projects/:id`, members, repositories, repository insights, sync  |
| 4   | AI Chat            | `/projects/:projectId/chat` (+ `/chat/:conversationId`) | `POST .../assistant/ask`, conversations                                |
| 5   | Profile & Settings | `/settings`                                             | `GET /me`, `GET /me/github-status`, `POST /auth/logout`                |

`/` redirects to `/projects` when logged in, otherwise to `/login`. Add a 404 page for unknown routes.

## App shell (all pages except Login)

- Top bar: app name, project switcher (once inside a project), user avatar menu (Settings, Log out).
- Inside a project: tabs or sub-nav for **Overview** (Project Details) and **AI Chat**.
- Global toast notifications for mutations (repo connected, sync started, member added, errors).

---

## F0 — Scaffold (Step 1, with backend Iteration 0) ✅

- Bare `npm create vite` app: React + TypeScript (strict), ESLint + Prettier. No router, Redux or CSS framework yet.
- `src/lib/http.ts`: the single axios instance (`baseURL: VITE_API_URL`, `withCredentials: true`). `.env.example` with
  `VITE_API_URL=http://localhost:3000/api/v1`.
- Home page: app name and an **API status** line that calls `GET /health` on load and shows "API reachable" or
  "API unreachable" (with the error message and a Retry button).
- Jest (`ts-jest`, `jsdom`) + React Testing Library: tests for the status view rendered with each state (props only, no API calls).

**Done when:** `npm run dev` shows the home page saying the API is reachable (backend running) or unreachable (backend
stopped), and `npm run lint`, `npm run typecheck`, `npm run test` and `npm run build` pass.

---

## F1 — Login, auth handling, Settings (Step 2, with backend Iteration 1)

**Setup this iteration introduces** (`frontend/CLAUDE.md`): Tailwind + shadcn/ui, React Router (`createBrowserRouter`,
app shell, 404 page), Redux Toolkit store + typed hooks + the single `createApi` with the axios base query, `ApiError`
(`src/lib/api-error.ts`), `src/types/api.ts`, and the ESLint rules restricting `axios`/`fetch` imports. The F0 status line
moves into an RTK Query endpoint.

**Login (`/login`)**

- Short application introduction: what the hub does, with 3 feature highlights (connect repos, explore insights, ask the AI).
- "Continue with GitHub" button → `${VITE_API_URL}/auth/github`.
- If `?error=` is present, show a friendly message (access denied, state mismatch, server error).
- If already logged in, redirect to `/projects`.

**Auth callback (`/auth/callback`)**

- Spinner while `GET /me` loads (the cookies were set by the backend's redirect) → redirect to `/projects` (or the originally requested page,
  saved before the redirect to GitHub). On failure → `/login?error=callback_failed`.

**Auth infrastructure**

- `auth` slice holding only the session `status` (no token), updated from `getMe` matchers and a `sessionEnded` action.
  `useGetMeQuery` / `useLogoutMutation` in `features/auth/api.ts`. A session check on load (`/me`, with one refresh attempt),
  the axios 401 → single shared refresh → retry interceptor in `src/lib/http.ts`, and the `RequireAuth` route wrapper.
- Tests for the `auth` slice and `ApiError` parsing. The refresh interceptor is checked manually at the STOP:
  delete the `access_token` cookie in DevTools, reload → the session continues (refresh worked); delete both cookies → redirected to `/login`.

**Profile & Settings (`/settings`)**

- Profile card: avatar, name, username, email, link to the GitHub profile, member since, last login.
- Connected account: GitHub status badge (from `/me/github-status`: connected / token invalid), granted scopes,
  remaining API rate limit, and a "Reconnect GitHub" button (re-runs the login flow).
- Logout button, with a confirm dialog.

**Done when**

- [ ] Full login round-trip works in the browser, and a page reload keeps you logged in (cookies + `/me`).
- [ ] An expired access token is refreshed transparently; an expired refresh token sends you to `/login`.
- [ ] Logout clears state and the cookie, and protected routes redirect to `/login`.
- [ ] Settings shows real data. No token is visible to JavaScript: nothing in Redux DevTools, localStorage, the URL or `document.cookie`.

---

## F2 — Projects Dashboard (Step 3, with backend Iteration 2)

**`/projects`**

- Grid or list of project cards: name, description, my role badge (Owner/Member), member count, and per repository:
  `owner/name`, a **connection/sync status** badge (Not connected · Queued · Syncing · Ready · Failed) and
  **last sync time** ("5 minutes ago").
- Search box (client-side filter by name).
- "New project" button → dialog (name, description) → `POST /projects` → navigate to the new project.
- Empty state: "You're not assigned to any projects yet", with a create-project call to action.

**Done when**

- [ ] Only the user's projects appear; creating one updates the list without a reload.
- [ ] Loading skeletons, empty state and error state all render.

---

## F3 — Project Details (Steps 4 and 5, with backend Iterations 3 and 4)

**`/projects/:projectId`** has a header (project name, description, my role, repo switcher when there are several repos,
**Sync now** button for owners, sync status badge, and a **Refresh** button that refetches the page's data) and these sections:

| Section           | Content                                                                                             | Endpoint                  |
| ----------------- | --------------------------------------------------------------------------------------------------- | ------------------------- |
| Summary           | AI-generated project summary (or "Summary appears after the first sync")                            | `overview`                |
| GitHub statistics | stars, forks, watchers, open issues, open PRs, default branch, created / last push, license, topics | `overview`                |
| Technology stack  | language breakdown chart (Recharts) + detected frameworks                                           | `languages`, `tech-stack` |
| Libraries         | dependencies and devDependencies tables, searchable                                                 | `tech-stack`              |
| Project structure | collapsible file tree, each node linking to GitHub                                                  | `structure`               |
| Recent commits    | paginated list: message, author avatar, relative time, link                                         | `commits`                 |
| Pull requests     | open/closed/merged filter: title, author, **reviewers** with review state, dates, link              | `pulls`                   |
| Contributors      | avatars + contribution counts, sorted                                                               | `contributors`            |
| Collaborators     | GitHub collaborators with permission level, or "Not available (requires push access)"               | `collaborators`           |
| Project members   | people with access in this app + roles. Owners can add (by GitHub username), change role, remove    | `/projects/:id/members`   |
| Recent activity   | timeline feed: pushes, PRs opened/merged, reviews, issues, releases                                 | `activity`                |

Layout: a summary + stats row at the top, then tabs: **Overview** (summary, stats, tech stack, activity),
**Code** (structure, libraries), **Commits & PRs**, **People** (contributors, collaborators, members).
Each section loads independently, so one failing GitHub call doesn't blank the whole page.

**Owner-only actions**

- "Connect repository" dialog (`owner/name` or URL) when the project has no repos, plus an "Add repository" button.
- Sync now → `useTriggerSyncMutation` (`POST .../sync`) → the status badge shows QUEUED. No automatic polling in Phase 1:
  the user refreshes the page (or clicks Refresh) to see the current stage and progress (`Fetching files 40/120`) from
  `GET .../sync-status`. When the status is READY, the summary, tech stack and structure show the new data.
  On FAILED, show the error and a Retry button. (Live progress arrives with Socket.IO in Phase 2.)
- The selected repo (repo switcher) is stored in the `projectDetails` slice, so it survives navigating to the chat and back.
- Disconnect repository (confirm dialog).

**Done when**

- [ ] Every section shows real data for a connected repo, with independent loading and error states.
- [ ] Members see everything but no owner-only buttons.
- [ ] After Sync now, refreshing shows the current stage/progress; once READY, the summary, tech stack and structure show real data.
- [ ] A non-member visiting the URL sees the "not found or no access" page.

---

## F4 — AI Chat (Step 6, with backend Iteration 5)

**`/projects/:projectId/chat` and `/projects/:projectId/chat/:conversationId`**

- **Left sidebar:** conversation history (title + relative time), "New chat" button, and delete (with confirm).
- **Main panel:** `useChat` from `@ai-sdk/react`, pointed at `POST ${VITE_API_URL}/projects/:projectId/assistant/ask`
  through `src/features/chat/chat-transport.ts`: the AI SDK's fetch-based transport (the one allowed exception to axios,
  because it needs a streamed response body). It sends `credentials: 'include'`, the `X-Requested-With` header and
  `conversationId` in the request body. If the stream returns 401, refresh through `http` (`POST /auth/refresh`) once, then retry.
  Conversation list, load and delete are RTK Query endpoints (`Conversation` tag). Invalidate the conversation list
  when a new conversation's first answer finishes.
  - Streamed assistant answers rendered as Markdown with syntax-highlighted code blocks and a copy button.
  - **Source references** under each answer: chips/cards with the source type icon (doc, code, PR, issue, commit),
    title or file path (with line range for code), linking to GitHub. Inline `[1]`, `[2]` citations jump to the matching source.
  - Stop-generation button while streaming, and retry on error.
- **Empty state:** suggested starter questions, each a clickable chip:
  "Give me an architecture overview", "What are the main API endpoints?", "Which libraries does this project depend on?",
  "What changed in the last 10 commits?", "Summarize the open pull requests", "How do I run this project locally?"
- If the repo isn't synced yet (no READY repos), show a banner and disable the input, with a link to Project Details.
- After the first answer in a new chat, update the URL to `/chat/:conversationId` and refresh the sidebar.

**Done when**

- [ ] Streaming works end to end, with sources rendered and linking to GitHub.
- [ ] Reloading a conversation URL restores its full history (with sources).
- [ ] Conversations from other users never appear (checked at the STOP with accounts A and B).
- [ ] An unanswerable question shows the assistant's "couldn't find this" reply cleanly.

---

## F5 — Polish (Step 7, with backend Iteration 6)

- Consistent loading skeletons, empty states, error boundaries per route, toasts for mutations.
- Responsive layout (chat sidebar collapses on narrow screens), dark mode via shadcn theme.
- Handle 429 responses from the backend (rate limits) with a friendly "try again in N seconds".
- A written demo script in `README.md` that walks through every page with accounts A and B (used at the STOP).

**Done when**

- [ ] Lint, typecheck, unit tests and build pass.
- [ ] The user completes the full demo script with real data and both accounts.
- [ ] The README covers frontend setup and env vars.
