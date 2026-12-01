# Personal Financial — Frontend

Personal finance web app (track balances, spending, budgets, savings). This repo is the **React SPA only**. It talks exclusively to a **BFF (Backend-for-Frontend)** that will be built separately; the SPA never calls downstream services directly and never stores auth tokens.

## Stack

| Concern | Choice |
| --- | --- |
| Build / dev server | Vite 8 (`@vitejs/plugin-react`) |
| Language | TypeScript 7 (strict-ish, `verbatimModuleSyntax` → use `import type`) |
| UI | React 19 |
| Routing | `react-router-dom` v7 (data router: `createBrowserRouter`) |
| Server state / BFF calls | `@tanstack/react-query` v5 + `axios` |
| Forms & validation | `react-hook-form` + `zod` v4 + `@hookform/resolvers` |
| Styling | Tailwind CSS v4 via `@tailwindcss/vite` (config lives in `src/index.css` `@theme`) |
| Icons | `lucide-react` |
| Class helpers | `clsx` + `tailwind-merge` → `cn()` in `src/lib/cn.ts` |
| Lint | `oxlint` |

## Commands

```bash
npm run dev       # dev server (http://localhost:5173), proxies /api → BFF
npm run build     # tsc -b && vite build
npm run lint      # oxlint
npm run preview   # serve the production build
```

Always run `npm run build` and `npm run lint` after changes.

## Project structure

```
src/
  main.tsx                 # React root + QueryClientProvider
  App.tsx                  # Router: GuestOnly(/login) and RequireAuth(/) route groups
  index.css                # Tailwind import + theme tokens (brand colors, Inter font, animations)
  vite-env.d.ts            # Typed env vars
  lib/
    http.ts                # axios instance (baseURL /api, withCredentials) + ApiError/toApiError
    cn.ts                  # className merge helper
  components/
    Logo.tsx
    ui/                    # Reusable primitives: Button, TextField, FullScreenLoader
  features/
    auth/                  # Everything auth: api, mock api, hooks, guards, schema, LoginPage
  pages/
    DashboardPage.tsx      # Placeholder post-login page
```

Conventions:
- Feature code goes in `src/features/<feature>/` (api, hooks, components, schemas together). Generic UI goes in `src/components/ui/`.
- Use the `@/` path alias for imports from `src`.
- All BFF calls go through `http` from `src/lib/http.ts` and are wrapped in React Query hooks (`useQuery` / `useMutation`). No `fetch` in components.
- Forms: `react-hook-form` + a `zod` schema; show field errors via `TextField`'s `error` prop.
- Design language: clean, modern, rounded-xl, emerald→sky gradient brand (`brand-*` colors), dark-mode aware (`dark:` variants via `prefers-color-scheme`).

## Auth model

Cookie-based session handled by the BFF (httpOnly, Secure, SameSite cookie). The SPA only knows "who am I" through `GET /auth/me`.

Expected BFF contract (paths relative to `VITE_API_BASE_URL`, default `/api`):

| Method | Path | Body | Response |
| --- | --- | --- | --- |
| POST | `/auth/login` | `{ email, password, rememberMe }` | `200 User` + sets cookie, `401` on bad credentials |
| GET | `/auth/me` | — | `200 User`, `401` if no session |
| POST | `/auth/logout` | — | `204`, clears cookie |

`User = { id: string; email: string; name: string }`. Error bodies may include `{ message }`, which is surfaced to the user.

Flow: `useCurrentUser()` (React Query key `['auth','me']`) drives `RequireAuth` / `GuestOnly` guards. Login sets that query's data; logout clears the whole query cache. After login the user is sent back to the page they originally requested.

### Mock auth (until the BFF exists)

`src/features/auth/mockApi.ts` implements the same `AuthApi` interface in the browser.
- **On by default in `npm run dev`**, off in production builds.
- Force it with `VITE_USE_MOCK_AUTH=true` / `false` in `.env.local`.
- Demo credentials: `demo@example.com` / `password123`.

## Environment variables

Create `.env.local` (git-ignored) as needed:

```
BFF_URL=http://localhost:8080   # dev proxy target for /api (vite.config.ts)
VITE_API_BASE_URL=/api          # base path for axios
VITE_USE_MOCK_AUTH=true         # true | false; defaults to mock in dev
```

## Current state (2026-12-01)

Done:
- [x] Project scaffolded (Vite + React + TS), dependencies installed
- [x] Tailwind v4 theme, `@/` alias, `/api` dev proxy to BFF
- [x] HTTP client with cookie credentials and normalized `ApiError`
- [x] Auth layer: BFF client + in-browser mock, React Query hooks, route guards
- [x] Modern login page (split layout with brand panel, email/password, show/hide password, remember me, validation, error alert, loading state, responsive, dark mode)
- [x] Placeholder dashboard with sign out

Next / not started:
- [ ] BFF (separate project) implementing the auth contract above
- [ ] Real dashboard (balances, accounts, transactions, budgets)
- [ ] Forgot-password flow (link is a placeholder `#`)
- [ ] Sign-up flow (if needed)
- [ ] Global 401 handling (axios interceptor → reset `['auth','me']` and redirect to /login)
- [ ] Testing setup (Vitest + Testing Library)
- [ ] Code-splitting routes (build currently warns about a >500 kB chunk)
