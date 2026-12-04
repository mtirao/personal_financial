# Personal Financial

React SPA for personal finance tracking. Talks to a separate BFF over a cookie-based session.

```bash
npm install
npm run dev
```

In development, auth is mocked — sign in with `demo@example.com` / `password123`.

See [CLAUDE.md](./CLAUDE.md) for stack, structure, BFF contract and current status.

## Run everything locally

```bash
scripts/dev-stack.sh start     # auth, profiles, financial, BFF and this app (see CLAUDE.md)
scripts/dev-stack.sh status
scripts/dev-stack.sh stop
```
