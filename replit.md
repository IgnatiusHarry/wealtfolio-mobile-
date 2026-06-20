# WealthFolio / Quantfolio

A Supabase-backed personal wealth portfolio dashboard (net worth, cash, investments, FX, AI insights, Telegram alerts). Migrated from a Next.js (pages-router) Vercel/v0 export into the Replit pnpm-workspace stack: a Vite + React web artifact plus an Express API server.

## Run & Operate

- Apps run via Replit **workflows**, not root-level `pnpm dev`:
  - `artifacts/wealth-dashboard: web` — the Vite + React frontend
  - `artifacts/api-server: API Server` — the Express API (migrated `pages/api/*` routes)
- `pnpm --filter @workspace/wealth-dashboard run dev` — run the web app directly (needs `PORT`/`BASE_PATH`)
- `pnpm --filter @workspace/api-server run build` — esbuild bundle of the API server
- `pnpm run typecheck` — full typecheck across all packages

## Required environment variables

The app needs the user's own Supabase project. Add these via the Secrets tab:

- **Web app (`wealth-dashboard`)** — build-time, must be `VITE_`-prefixed:
  - `VITE_SUPABASE_URL`
  - `VITE_SUPABASE_ANON_KEY`
- **API server (`api-server`)** — runtime, keeps the original Next.js names:
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
  - `SUPABASE_SERVICE_ROLE_KEY` (service-role; bypasses RLS)
- Optional (only if those features are used): `OPENROUTER_API_KEY` / AI provider keys, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, `TELEGRAM_WEBHOOK_SECRET`, `MULTI_USER_ENABLED`, `ALLOW_DEV_AUTH_BYPASS`.

Until Supabase secrets are set, the UI renders fully but API calls return 401 (auth required) — this is expected.

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Web: Vite 7 + React 18, wouter (routing), plain CSS (`src/globals.css`, `data-theme` attribute), styled-jsx, recharts, lucide-react, react-grid-layout, react-hot-toast, @supabase/supabase-js
- API: Express 5, esbuild bundle, @supabase/supabase-js (service role)

## Where things live

- `artifacts/wealth-dashboard/` — frontend
  - `src/pages/` — route components (`index`, `landing`, `login`, `Trading-agent`)
  - `src/components/`, `src/lib/` — copied from the original app (kept as `.jsx`)
  - `src/lib/next-shim/` — shims replacing `next/router`, `next/head`, `next/image`, `next/link`, `next/dynamic`
  - `src/App.tsx` — wouter routes + providers (theme, settings, Toaster)
  - `src/globals.css` — the original global stylesheet (source of truth for theme)
- `artifacts/api-server/` — backend
  - `src/legacy/pages/api/**` + `src/legacy/lib/**` — verbatim copy of the original API routes and server libs (structure preserved so relative imports resolve)
  - `src/routes/legacy.ts` — **auto-generated** router mapping each `pages/api` file to an Express route (`[id]` → `:id`); do not hand-edit

## Architecture decisions

- Next.js → Vite via thin shims rather than rewriting each page, to preserve markup/styles exactly.
- The app uses plain CSS + `data-theme`, NOT Tailwind — the scaffold's Tailwind setup is inert here; `globals.css` drives all styling.
- API routes are ported with a generated adapter: each handler's default export is already an Express-compatible `(req, res)` fn (auth/db injected by `withAuth`). The adapter merges `req.params` into `req.query` so dynamic-segment handlers (reading `req.query.id`) keep working under Express 5.
- Server keeps the original `NEXT_PUBLIC_*` env var names (faithful to the import); the client uses `VITE_*`.

## Gotchas

- `.jsx` extension is required for JSX files (Vite won't parse JSX in `.js`).
- styled-jsx works via the `styled-jsx/babel` plugin wired into `@vitejs/plugin-react` in `vite.config.ts`.
- If you add/rename `pages/api` files, regenerate `src/routes/legacy.ts`.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
