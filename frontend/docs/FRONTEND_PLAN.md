# Frontend Plan — Phase 1 (MVP)

Rules, stack and auth flow are in `frontend/CLAUDE.md`. Each frontend iteration (F0–F5) is part of one build step
in the root `CLAUDE.md`, built together with its backend iteration, with **no mock data**. Follow the `feature-slice` skill:
build the step in both apps → STOP for the user's check. Each iteration adds only the libraries it needs.
The endpoints listed per page are the contract between the apps.
"Done when" items are checked by the user at the STOP with real data and their two GitHub accounts (A and B).

## Pages

| #   | Page                    | Route                                                     | Backend endpoints                                                       |
| --- | ----------------------- | --------------------------------------------------------- | ----------------------------------------------------------------------- |
| 1   | Login                   | `/login` (+ `/auth/callback`)                             | `GET /auth/github` (browser redirect), `GET /me`, `POST /auth/refresh`  |
| 2   | Repositories dashboard  | `/repos`                                                  | `GET /repos`                                                            |
| 3   | Repository details      | `/repos/:owner/:name`                                     | `GET /repos/:owner/:name` + its insight, sync and summary endpoints     |
| 4   | AI Chat (on the repo)   | `/repos/:owner/:name/chat` (+ `/chat/:conversationId`)    | `POST .../assistant/ask`, `.../conversations`                           |
| 5   | Profile & Settings      | `/settings`                                               | `GET /me`, `GET /me/github-status`, `POST /auth/logout`                 |

`/` redirects to `/repos` when logged in, otherwise to `/login`. Add a 404 page for unknown routes.
There are no hub projects, members or roles: GitHub decides which repositories a user can see (ADR 0014).

## App shell (all pages except Login)

- Top bar: app name, **Repositories** link, user avatar menu (Settings, Log out).
- Inside a repository: header with `owner/name` and tabs or sub-nav for **Overview** (Repository details) and **AI Chat**.
- Global toast notifications for mutations (sync started, conversation deleted, errors).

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

## F1 — Login, auth handling, Settings (Step 2, with backend Iteration 1) ✅

**Setup this iteration introduces** (`frontend/CLAUDE.md`): Tailwind + shadcn/ui, React Router (`createBrowserRouter`,
app shell, 404 page), Redux Toolkit store + typed hooks + the single `createApi` with the axios base query, `ApiError`
(`src/lib/api-error.ts`), `src/types/api.ts`, and the ESLint rules restricting `axios`/`fetch` imports. The F0 status line
moves into an RTK Query endpoint.

**Login (`/login`)**

- Short application introduction: what the hub does, with 3 feature highlights (see your GitHub repos, explore insights, ask the AI).
- "Continue with GitHub" button → `${VITE_API_URL}/auth/github`.
- If `?error=` is present, show a friendly message (access denied, state mismatch, server error).
- If already logged in, redirect to `/repos`.

**Auth callback (`/auth/callback`)**

- Spinner while `GET /me` loads (the cookies were set by the backend's redirect) → redirect to `/repos` (or the originally requested page,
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

## F2 — Repositories dashboard (Step 3, with backend Iteration 2) — built, waiting for the user's check

The first version of this step (projects with members and roles) was replaced per ADR 0014.

**`/repos`** — the default landing page after login; the top bar's "Repositories" link

- Lists the user's own GitHub repositories (owned and collaborator) from `GET /repos?q=&type=&page=&pageSize=`
  (`useGetReposQuery`, `Repo` tag).
- **Search box** (debounced, sent as `q`) and a **type filter**: All / Owner / Collaborator (sent as `type`).
- Repo cards: `owner/name`, **Private** badge, description, language, stars, forks, an **Owner** / **Collaborator** badge
  (`myAccess`), last push ("pushed 3 days ago") and an "Open on GitHub" link. The repository detail page comes in Step 4.
- **Prev / Next** pagination (`page`, `total`).
- States: loading skeletons, empty ("You don't have any repositories on GitHub yet"), no match for the search/filter,
  and error with a **Retry** button (e.g. backend stopped, 429 rate limit, 502 "GitHub is unavailable"). When GitHub rejects
  the stored token (502 with `details.reason: "github_reauth_required"`), a **"Log in with GitHub again"** screen
  replaces the Retry error.

**Done when**

- [ ] Accounts A and B each see only their own repos (owned and collaborator), including private ones.
- [ ] Search and the Owner / Collaborator filter work; pagination moves between pages.
- [ ] With the backend stopped, `/repos` shows the error state with Retry.

---

## F3 — Repository details (Steps 4 and 5, with backend Iterations 3 and 4)

**`/repos/:owner/:name`** has a header (`owner/name`, private badge, description, "Open on GitHub" link, my permission,
**Sync now** button for users with `write` permission or higher (Step 5), sync status badge, and a **Refresh** button that
refetches the page's data) and these sections:

| Section            | Content                                                                                             | Endpoint                  | Step |
| ------------------ | --------------------------------------------------------------------------------------------------- | ------------------------- | ---- |
| GitHub statistics  | stars, forks, watchers, open issues, default branch, created / last push, license, topics           | `GET /repos/:owner/:name` | 4    |
| Recent commits     | paginated list: message, author avatar, relative time, link                                         | `commits`                 | 4    |
| Pull requests      | open/closed/all filter: title, author, **reviewers** with review state, dates, link                 | `pulls`                   | 4    |
| Issues             | open/closed/all filter: title, author, labels, comments, dates, link                                | `issues`                  | 4    |
| Contributors       | avatars + contribution counts, sorted                                                               | `contributors`            | 4    |
| Collaborators      | GitHub collaborators with permission level, or "Not available (requires push access)"               | `collaborators`           | 4    |
| Languages          | language breakdown chart (Recharts)                                                                 | `languages`               | 4    |
| Recent activity    | timeline feed: pushes, PRs opened/merged, reviews, issues, releases                                 | `activity`                | 4    |
| Summary            | AI-generated repository summary (or "Summary appears after the first sync")                         | `summary`                 | 5    |
| Technology stack   | detected frameworks next to the language chart                                                      | `tech-stack`              | 5    |
| Libraries          | dependencies and devDependencies tables, searchable                                                 | `tech-stack`              | 5    |
| Structure          | collapsible file tree, each node linking to GitHub                                                  | `structure`               | 5    |

Layout: a summary + stats row at the top, then tabs: **Overview** (summary, stats, languages/tech stack, activity),
**Code** (structure, libraries), **Commits & PRs** (commits, pull requests, issues), **People** (contributors, collaborators).
Each section loads independently, so one failing GitHub call doesn't blank the whole page.
A 404 from `GET /repos/:owner/:name` shows the "Repository not found or you don't have access on GitHub" page.

**Part 1 (Step 4):** the GitHub sections (statistics, commits, PRs, issues, contributors, collaborators, languages, activity),
all live from GitHub with the user's own token. Repo cards on `/repos` now link here.

**Part 2 (Step 5): sync**

- Sync now (shown only when `permission` is `write`, `maintain` or `admin`) → `useStartSyncMutation` (`POST .../sync`)
  → the status badge shows QUEUED. No automatic polling in Phase 1: the user refreshes the page (or clicks Refresh) to see
  the current stage and progress (`Fetching files 40/120`) from `GET .../sync-status`. When the status is READY, the summary,
  tech stack and structure show the new data. On FAILED, show the error and a Retry button.
  (Live progress arrives with Socket.IO in Phase 2.)
- Never synced: the Summary section and the Code tab show "Not synced yet" (with Sync now for users who can sync).

**Done when**

- [ ] Part 1: every GitHub section shows real data for a real repo, with independent loading and error states.
- [ ] Part 1: opening a repo you can't access on GitHub shows the "not found or no access" page.
- [ ] Part 2: after Sync now, refreshing shows the current stage/progress; once READY, the summary, tech stack and structure show real data.
- [ ] Part 2: a user with only read access sees the synced data but no Sync now button (and the backend refuses with 403).

---

## F4 — AI Chat on the repository page (Step 6, with backend Iteration 5)

**`/repos/:owner/:name/chat` and `/repos/:owner/:name/chat/:conversationId`** (the **AI Chat** tab of the repository page)

- **Left sidebar:** the user's own conversations for this repo (title + relative time), "New chat" button, and delete (with confirm).
- **Main panel:** `useChat` from `@ai-sdk/react`, pointed at `POST ${VITE_API_URL}/repos/:owner/:name/assistant/ask`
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
  "Give me an architecture overview", "What are the main API endpoints?", "Which libraries does this repository depend on?",
  "What changed in the last 10 commits?", "Summarize the open pull requests", "How do I run this locally?"
- If the repo isn't synced yet (not READY), show a banner and disable the input, with a link to the Overview tab.
- After the first answer in a new chat, update the URL to `.../chat/:conversationId` and refresh the sidebar.

**Done when**

- [ ] Streaming works end to end, with sources rendered and linking to GitHub.
- [ ] Reloading a conversation URL restores its full history (with sources).
- [ ] Conversations from other users never appear, and B can't chat about a repo B can't access on GitHub (checked at the STOP with accounts A and B).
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
