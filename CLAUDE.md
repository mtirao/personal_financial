# Personal Financial — Frontend

Personal finance web app (track balances, spending, budgets, savings). This repo is the **React SPA only**. It talks exclusively to a **BFF (Backend-for-Frontend)**; the SPA never calls downstream services directly and never stores auth tokens.

Backend chain (local dev):

```
SPA (Vite :5173) --/api proxy--> wanaka_bff (Elixir, :4000) --> wanaka_authentication (Haskell, :3001)  login
                                 ~/Workspace/elixir/wanaka_bff  |-> wanaka_profiles      (Haskell, :3002)  profile
                                                                \-> wanaka_financial     (Haskell, :3003)  assets, debts,
                                                                    ~/Workspace/haskell/wanaka_financial    expenses, preferences
```

A native iOS client for the login and expenses flows lives in `~/Workspace/Xcode/personal_financial` (SwiftUI, same BFF contracts).

Everything goes through that chain when the mocks are off. wanaka_bff itself serves `/fx/rates` (configured **sample** rates) and `/net-worth` (aggregated from wanaka_financial). The in-browser mock (below) is still the default in `npm run dev`.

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

### Whole local stack: `scripts/dev-stack.sh`

Starts/stops wanaka_authentication (:3001), wanaka_profiles (:3002), wanaka_financial (:3003), wanaka_bff (:4000) and this app (:5173) in dependency order (repos under `WANAKA_HOME`, default `~/Workspace`):

```bash
scripts/dev-stack.sh start            # preflight (Postgres, application.conf files, wanaka_financial DB),
                                      # build (stack build / mix compile — no-ops when current), start, wait for health
scripts/dev-stack.sh status           # port, pid, managed?, health
scripts/dev-stack.sh restart bff      # one or more services; --no-build skips the build step
scripts/dev-stack.sh logs [svc]       # follow logs (.dev-stack/logs/)
scripts/dev-stack.sh stop             # stops what it started (whole process groups)
```

`--force` also stops/replaces processes on those ports that the script didn't start (e.g. servers launched by hand). npm shortcuts: `npm run stack:start|stop|restart|status`. State (logs, pids) is in `.dev-stack/` (git-ignored). Building on every start matters: a stale wanaka_authentication binary once issued tokens without `token_use` and caused a login loop.

## Project structure

```
src/
  main.tsx                 # React root + QueryClientProvider
  App.tsx                  # Router: GuestOnly(/login); RequireAuth → AppLayout(/, /assets, /debts, /expenses, detail pages)
  index.css                # Tailwind import + theme tokens (brand colors, Inter font, animations)
  vite-env.d.ts            # Typed env vars
  lib/
    http.ts                # axios instance (baseURL /api, withCredentials), ApiError, request() helper
    mock.ts                # isMockApi switch, mockDelay, newId — shared by all mock APIs
    format.ts              # formatMoney / formatPercent / formatDate / todayIso / monthsAgoIso (dates are YYYY-MM-DD, local)
    cn.ts                  # className merge helper
  hooks/
    useElementWidth.ts     # ResizeObserver width, for responsive SVG charts
  components/
    AppLayout.tsx          # Authenticated shell: sticky top bar, nav (Overview/Assets/Debts/Expenses), avatar, sign out
    Logo.tsx
    charts/                # LineChart (money over time), BarChart (per-day columns), ticks.ts (see "Charts")
    ui/                    # Primitives: Button, TextField, SelectField, Dialog (native <dialog>),
                           # ConfirmDialog, Alert, Card, PageStates (PageLoader/ErrorState/EmptyState)
  features/
    auth/                  # api, mockApi, hooks, guards, schema, LoginPage
    assets/                # assets AND debts: types, categories (+ KIND_TEXT wording), schema, api,
                           # mockApi, hooks, HoldingsPage, AssetDetailPage, components/ (dialogs, badges)
    net-worth/             # api (+ contract), mockApi (aggregation), hooks, OverviewPage
    expenses/              # daily spending: types, categories, schema, month helpers, api, mockApi,
                           # hooks, ExpensesPage, components/ExpenseDialog (add/edit/delete)
    fx/                    # exchange rates: api (+ convert()), hooks
    preferences/           # user preferences (base currency): api, hooks, BaseCurrencySelect
    profile/               # user profile from wanaka_profiles: api, schema, hooks (useProfile, useSaveProfile,
                           # displayName), ProfilePage, ProfileDialog (create / edit form)
```

Conventions:
- Feature code goes in `src/features/<feature>/` (api, hooks, components, schemas together). Generic UI goes in `src/components/ui/`.
- Every feature `api.ts` defines an interface + the BFF client + exports `isMockApi ? mock : bff`. The expected BFF contract is written as a comment at the top of each `api.ts` — keep it in sync with this file.
- Use the `@/` path alias for imports from `src`.
- All BFF calls go through `http` / `request()` from `src/lib/http.ts` and are wrapped in React Query hooks (`useQuery` / `useMutation`). No `fetch` in components.
- Forms: `react-hook-form` + a `zod` schema; show field errors via `TextField`'s `error` prop.
- Design language: clean, modern, rounded-xl, emerald→sky gradient brand (`brand-*` colors), dark-mode aware (`dark:` variants via `prefers-color-scheme`).
- Money is always shown with its currency via `formatMoney`; calendar dates are `YYYY-MM-DD` strings parsed as local dates (`parseIsoDate`), never `new Date('YYYY-MM-DD')` (UTC shift).

## Auth model

Token-handler pattern: **wanaka_authentication** issues a JWT (`GET /api/wanaka/accounts/login` with HTTP Basic credentials → `{ accesstoken, tokentype, refreshtoken }`); **wanaka_bff** calls it, keeps the JWT in its server-side session store and gives the browser only an httpOnly `wanaka_session` cookie (`SameSite=Lax`, 1 h TTL). The SPA only knows "who am I" through `GET /auth/me`.

wanaka_bff contract (paths relative to `VITE_API_BASE_URL`, default `/api`):

| Method | Path | Body | Response |
| --- | --- | --- | --- |
| POST | `/auth/login` | `{ username, password, rememberMe }` | `200 { user }` + cookie; `401` (auth service's `{ errorCode, errorMessage }` passed through); `502` if the auth service is down |
| GET | `/auth/me` | — | `200 { user }`, `401` if no session |
| POST | `/auth/logout` | — | `200 { ok: true }`, clears cookie |

- `username` is the tenant `user_name` in wanaka_authentication (email or plain username — the login field accepts both).
- The auth service returns no profile, so the BFF's `user` is the JWT claims (`sub`, `aud`, `exp`) plus `id` (= `sub`) and the `username` typed at login. `toUser()` in `src/features/auth/api.ts` maps it to the app's `User = { id, email, name }` (name = username, or the part before `@`).
- Errors: `toApiError` reads `message` (BFF) or `errorMessage` (wanaka services). Login shows "Incorrect username or password" for 401 and a "service unavailable" message for 5xx / no response.
- `rememberMe` is sent but **ignored by wanaka_bff** (the cookie always lasts the session TTL). Logout only drops the BFF session; wanaka_authentication has no revoke endpoint, so the JWT itself stays valid until it expires (10 days).

Flow: `useCurrentUser()` (React Query key `['auth','me']`) drives `RequireAuth` / `GuestOnly` guards. Login sets that query's data; logout clears the whole query cache. After login the user is sent back to the page they originally requested.

## Profile

`Profile = { firstname, lastname, email, cellphone, phone, gender, address, city }` (empty string = not set). wanaka_bff forwards the session JWT to wanaka_profiles `/api/wanaka/profile/me`, which acts on the JWT `sub` (= `User.id`):

| Method | Path | Body | Response |
| --- | --- | --- | --- |
| GET | `/profile` | — | `200 Profile`, `404 PROFILE_NOT_FOUND` (no profile yet) |
| POST | `/profile` | `Profile` (all 8 fields) | `204` created, `409 PROFILE_ALREADY_EXISTS` |
| PUT | `/profile` | `Profile` (all 8 fields) | `204` updated, `404` if none |

All: `400 INVALID_REQUEST_BODY` (missing/non-string field), `401` (see below), `502` unreachable. The BFF forwards only the 8 fields.

- `404` on GET → `null` ("No profile yet" + **Create profile**); the session stays valid.
- `ProfileDialog` creates (POST, email prefilled from the account) or edits (PUT). Validation (`schema.ts`): first/last name required; email empty or valid; phones digits/spaces/`+()-`; length caps. Gender is a select (Female / Male / Non-binary / Prefer not to say / Not set) that keeps any other stored value. Unset fields are sent as `""`.
- `502 upstream_auth_rejected`: wanaka_profiles refused a still-valid token (e.g. `TOKEN_OUTDATED` from an outdated auth build, `INVALID_TOKEN` from a JWT-secret mismatch). The session is kept: the header falls back to the username and `/profile` shows the BFF's message with "Try again". `useProfile` retries only network failures, never HTTP errors.
- `useSaveProfile(mode)`: on success sets `['profile']` to the saved data and refetches; on 409/404 refetches (created/deleted elsewhere) and shows a message; on 401 signs out.
- `401` (`unauthorized` / `session_expired` — the BFF ends its session when wanaka_profiles rejects the JWT, e.g. `TOKEN_OUTDATED`) → `useProfile` sets `['auth','me']` to `null`, so the guards send the user to /login.
- Query key `['profile']`, enabled only while signed in; cleared on logout with the rest of the cache.
- Used by the header (name + initials, links to `/profile`) and `ProfilePage` (details, account id, create/edit). It follows the **auth** mock switch (`isMockAuth`), since the real profile needs the real session; the mock profile (`pf.mock.profile`) starts empty.

## Assets & debts

Users record what they **own** (cash, bank account, stocks & equity, crypto, retirement fund, real estate, vehicle, other) and what they **owe** (mortgage, car loan, personal loan, credit card, student loan, other debt), each with a **dated value history**.

Both are the same entity (`Asset` in `src/features/assets/types.ts`) with `kind: 'asset' | 'liability'`. UI wording per kind ("asset/value" vs "debt/balance", list path) lives in `KIND_TEXT` (`categories.ts`). Categories are partitioned by kind (`CATEGORIES_BY_KIND`).

Domain rules:
- Liability values are **positive amounts owed**. Net worth = assets − liabilities.
- Each item has a fixed `currency` (set at creation, not editable — its history is in that currency).
- Values are `Valuation`s: `{ value, valuedAt (YYYY-MM-DD), note }`. History is append-only; updating a value = adding a valuation. Backdating is allowed; future dates are not.
- At most **one valuation per item per date** (BFF returns 409 on duplicates).
- The **current value** is the valuation with the latest `valuedAt` (not the most recently created). The BFF returns it denormalized on `Asset` as `currentValue` / `currentValueDate`, plus `previousValue` for the change badge.
- An item always has ≥ 1 valuation (creating one creates the first valuation; deleting the last → 409). Deleting an item deletes its history.
- Change badges: up is good for assets, **down is good for debts** (`ChangeBadge positiveIsGood`).

Expected BFF contract:

| Method | Path | Body | Response |
| --- | --- | --- | --- |
| GET | `/assets` | — | `200 Asset[]` (both kinds; client filters) |
| POST | `/assets` | `{ kind, name, category, currency, notes, value, valuedAt }` | `201 Asset` (also creates first valuation) |
| GET | `/assets/:id` | — | `200 Asset`, `404` |
| PATCH | `/assets/:id` | `{ name, category, notes }` | `200 Asset` |
| DELETE | `/assets/:id` | — | `204` |
| GET | `/assets/:id/valuations` | — | `200 Valuation[]`, newest `valuedAt` first |
| POST | `/assets/:id/valuations` | `{ value, valuedAt, note }` | `201 Valuation`, `409` if date already recorded |
| DELETE | `/assets/:id/valuations/:valuationId` | — | `204`, `409` if it's the only one |

React Query keys: `['assets']` (one list for both kinds, `useAssetsOfKind` filters via `select`), `['assets', id]`, `['assets', id, 'valuations']`. Every asset mutation invalidates `['assets']` **and** `['net-worth']`.

## Base currency & exchange rates

- The user's **base currency** is a preference (`GET/PUT /preferences` → `{ baseCurrency }`, default `USD`), changed with `BaseCurrencySelect` (optimistic update). All totals are converted into it.
- Rates: `GET /fx/rates?base=USD` → `{ base, asOf, source, rates }` where `rates[X]` = units of X per 1 base. `convert(amount, from, fx)` in `src/features/fx/api.ts`; returns `null` when no rate → the item is excluded from totals and the UI says so.
- The BFF owns the rate provider and caching. The mock uses **fixed sample rates** (`SAMPLE_PER_USD`) — not real market data.
- Known simplification: historical values are converted with **today's** rates.

## Expenses

Day-to-day spending (supermarket, eating out, transportation, entertainment, gym & sports, rent & home, bills & utilities, health, shopping, education, travel, other — `EXPENSE_CATEGORIES` / `EXPENSE_CATEGORY_META`).

- `Expense = { id, date (YYYY-MM-DD), amount (> 0), currency, category, description | null, createdAt, updatedAt }`. Each expense has its own currency; totals are converted to the base currency with today's rates (missing rate → excluded and flagged).
- Independent from assets/debts: logging an expense does **not** change any account balance or net worth (yet).
- The page shows one calendar month (`?month=YYYY-MM`, no future months). It fetches the previous month too, to compare: the current month is compared with the **same days** of last month, a past month with the whole previous month. A rise in spending is shown as bad (`positiveIsGood={false}`).

Expected BFF contract:

| Method | Path | Body | Response |
| --- | --- | --- | --- |
| GET | `/expenses?from=YYYY-MM-DD&to=YYYY-MM-DD` | — | `200 Expense[]` (inclusive range, newest date first) |
| POST | `/expenses` | `{ date, amount, currency, category, description }` | `201 Expense` |
| PATCH | `/expenses/:id` | same as POST | `200 Expense`, `404` |
| DELETE | `/expenses/:id` | — | `204`, `404` |

React Query keys: `['expenses', from, to]`; mutations invalidate `['expenses']`.

## Net worth

`GET /net-worth?currency=USD` → `NetWorthSummary` (`src/features/net-worth/api.ts`): totals for assets / liabilities / net worth, counts, `byCategory`, `history` (one point per date on which any valuation exists; each item counts at its latest valuation on or before that date, 0 before its first), `missingRates`, and FX info. The BFF computes it so the client doesn't fetch every item's history. Query key `['net-worth', currency]`.

## Pages

- `/` — **OverviewPage**: net worth hero with change over the selected range (3M / 1Y / All; the range's first point carries forward the last value before the cutoff), net-worth line chart, assets & debts totals (link to lists), breakdown by category (thin single-hue bars), FX footnote, missing-rate warning. Empty state offers "Add an asset" / "Add a debt".
- `/assets`, `/debts` — **HoldingsPage(kind)**: total in base currency, count, last update; list sorted by converted value with own-currency value, "≈ base" hint for foreign currencies, "as of" date, change badge. Add dialog.
- `/expenses` — **ExpensesPage**: month switcher, spent so far (vs last month), daily average, top category, spending-per-day bar chart, breakdown by category, transactions grouped by day (click to edit/delete). Add dialog uses a tap-to-pick category grid.
- `/profile` — **ProfilePage**: name, email, location, contact details ("Not set" for empty fields), account (signed-in name, user id), **Edit profile**; "No profile yet" + **Create profile** on 404.
- `/assets/:assetId`, `/debts/:assetId` — **AssetDetailPage**: current value/balance + date + change, history chart (≥ 2 values), history table, update / edit / delete.

## Charts

`BarChart` (`src/components/charts/BarChart.tsx`): single-series columns for non-negative values, rounded 4px tops on the baseline, ≥ 2px gaps, full-column hover targets with tooltip, ←/→ keys. Same colors and grid as below; the transaction list is its table view.

`LineChart` (`src/components/charts/LineChart.tsx`) follows the dataviz rules: single series (no legend; the label names it), 2px line, 10% area wash, ≥ 8px markers with a 2px surface ring, recessive 1px grid, nice ticks (negative values supported, zero line emphasized), crosshair + tooltip snapping to the nearest date, ←/→ keyboard inspection, and every chart has a table/list of the same data next to it. Series color `brand-600` (light) / `brand-500` (dark) — validated against the white and `slate-900` card surfaces; don't use `brand-400` for marks in dark mode (fails the lightness band).

## Mock backend (until the BFF serves everything)

`src/features/*/api.ts` pick a mock implementation of the same interface. Two switches in `src/lib/mock.ts`:
- `isMockApi` — data features (assets, expenses, preferences, fx, net worth). `VITE_USE_MOCK_API=true|false`; unset → **mock in `npm run dev`**, real BFF in production builds.
- `isMockAuth` — login/session only. `VITE_USE_MOCK_AUTH=true|false`; unset → same as `isMockApi`. Set `VITE_USE_MOCK_AUTH=false` to sign in for real through wanaka_bff while data stays mocked.

Mock state lives in `localStorage`: `pf.mockSession`, `pf.mock.assets`, `pf.mock.preferences`, `pf.mock.expenses`, `pf.mock.profile` (not per user).
- Mock-auth demo credentials: `demo@example.com` / `password123`.
- Records saved before `kind` existed are read as `kind: 'asset'`.
- Reset mock data: `localStorage.removeItem('pf.mock.assets')` in the devtools console.

## Environment variables

Create `.env.local` (git-ignored) as needed:

```
BFF_URL=http://localhost:4000   # dev proxy target for /api (wanaka_bff; also the default in vite.config.ts)
VITE_API_BASE_URL=/api          # base path for axios
VITE_USE_MOCK_AUTH=false        # real login through wanaka_bff → wanaka_authentication
VITE_USE_MOCK_API=false         # real data through wanaka_bff → wanaka_financial (defaults to mock in dev)
```

Restart `npm run dev` after changing `.env.local`.

### Running with real login

1. wanaka_authentication on :3001 (`stack exec wanaka-authentication` in its repo; needs its Postgres with tenant rows).
2. wanaka_profiles on :3002 (`stack exec profiles` in `~/Workspace/haskell/wanaka_profiles`; needs its Postgres and the same JWT secret as wanaka_authentication).
3. wanaka_financial on :3003 (`stack exec wanaka-financial` in `~/Workspace/haskell/wanaka_financial`; needs the `wanaka_financial` DB from `db/schema.sql` and the same JWT secret).
4. wanaka_bff on :4000 (`mix run --no-halt` in its repo). In dev it points `:auth` at `http://127.0.0.1:3001` and `profiles` at `http://127.0.0.1:3002` (`config/dev.exs`; `WANAKA_AUTH_URL` / `WANAKA_PROFILES_URL` override the URLs, `WANAKA_AUTH=sim` switches both back to the simulator, which accepts any username with any password except `wrong`). Restart it after pulling BFF changes.
5. `npm run dev` here with the `.env.local` above. Check the BFF sees the auth service as healthy: `curl -s localhost:4000/internal/lb/status`.

## Current state (2026-12-02)

Done:
- [x] Project scaffolded (Vite + React + TS), Tailwind v4 theme, `@/` alias, `/api` dev proxy
- [x] HTTP client with cookie credentials and normalized `ApiError`
- [x] Auth: BFF client + mock, React Query hooks, route guards, modern login page
- [x] Real login via wanaka_bff → wanaka_authentication (cookie session, email or username, friendly 401 / unavailable errors)
- [x] Assets, debts, valuations, expenses and preferences via wanaka_bff → wanaka_financial; net worth and FX from wanaka_bff; server validation messages shown per field (`toApiError`)
- [x] Global 401 handling: an axios interceptor (`main.tsx`) signs the user out on any data-call 401; `signOutLocally` / login drop every cached query so the next user never sees the previous user's data
- [x] Profile via wanaka_bff → wanaka_profiles: header name/initials, `/profile` page, create / edit dialog with validation, session-expired handling
- [x] App shell (top bar, Overview / Assets / Debts nav, sign out; icon-only nav on phones)
- [x] Assets & debts: create / edit / delete, dated value history (add / delete valuations), lists, detail pages with chart + history table
- [x] Base currency preference + FX conversion (single combined total, "≈" hints, missing-rate handling)
- [x] Overview: net worth over time with range filter, totals, breakdown by category
- [x] Expenses: log daily spending by category, monthly view with comparison, per-day chart, category breakdown, edit/delete

Next / not started:
- [ ] Real FX rates (wanaka_bff serves fixed sample rates) and historical rates for past net-worth points
- [ ] Honour `rememberMe` in wanaka_bff (session cookie vs persistent cookie)
- [ ] Monthly budgets per expense category; recurring expenses (rent, gym membership)
- [ ] Optionally link expenses to an account (pay from a bank account / credit card → updates its balance)
- [ ] Income, to show savings rate (income − expenses)
- [ ] Forgot-password flow (link is a placeholder `#`)
- [ ] Sign-up flow (if needed)
- [ ] Testing setup (Vitest + Testing Library) — so far verified manually with a headless-browser walkthrough
- [ ] Code-splitting routes (build warns about a >500 kB chunk)
