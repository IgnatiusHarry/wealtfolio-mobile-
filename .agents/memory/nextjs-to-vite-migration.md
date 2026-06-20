---
name: Next.js pages-router → Vite + React migration
description: Reusable approach for porting an imported Next.js (pages-router) app into a Replit pnpm-workspace Vite web artifact + Express api-server.
---

# Next.js (pages-router) → Vite + React, faithfully

Used for the wealth-dashboard/Quantfolio import. Goal of these imports is visual+functional parity, NOT a rewrite — preserve markup/styles exactly.

## Frontend (Vite web artifact)
- Copy `pages` (non-api), `components`, the **client-only** `lib` modules, `styles/globals.css`, `locales`, `public` into `src/`. Keep the same relative-import layout (pages→`../lib`, `../components`) so imports resolve unchanged.
- Determine which `lib` modules are client-side by grepping what `pages`+`components` import — do NOT copy server libs (they pull `fs`/`path`/secrets) into the web bundle.
- Replace Next built-ins with thin **shim modules** (`src/lib/next-shim/`) and sed-rewrite imports: `next/router`→wouter-based `useRouter`; `next/head`→`createPortal(children, document.head)`; `next/image`→`<img>`; `next/link`→`<a>`+wouter navigate; `next/dynamic`→`React.lazy`+`Suspense`. Rewrite `process.env.NEXT_PUBLIC_*`→`import.meta.env.VITE_*`.
- **Rename every JSX `.js`→`.jsx`** — Vite/esbuild won't parse JSX in `.js`. Extensionless imports still resolve, so no import edits needed.
- If the app uses Next's built-in **styled-jsx** (`<style jsx>`), install `styled-jsx` and add `babel: { plugins: ["styled-jsx/babel"] }` to `@vitejs/plugin-react`. Otherwise you get "Received true for non-boolean attribute jsx/global" warnings and unscoped styles.
- `_app.js`/`_document.js` are NOT pages: fold providers/CSS imports into `App.tsx`/`main.tsx`, and meta/manifest/theme-color into `index.html`.
- **Why .jsx + shims instead of rewrite:** preserves exact markup/styles; far less risk of visual regressions than hand-rewriting pages.

## Backend (Express api-server)
- Next `pages/api/*` default exports are already Express-compatible `(req,res)` handlers (auth/db injected by a `withAuth` wrapper). Copy `pages/api/**` + server `lib/**` into `src/legacy/` **mirroring the original tree** (`legacy/pages/api/...` + `legacy/lib/...`) so `../../lib/...` relative imports resolve.
- **Generate** the router (`src/routes/legacy.ts`): static-import every handler (esbuild can't bundle dynamic globs), map file→route (`index`→base, `[id]`→`:id`), register `router.all(route, wrap(h))`. Register static routes before dynamic ones.
- **Express 5 gotcha:** `req.query` is a getter — to feed dynamic-segment handlers that read `req.query.id`, override per-request: `Object.defineProperty(req, "query", { value: {...req.query, ...req.params}, writable: true, configurable: true })`.
- Mark the generated file `// @ts-nocheck` so tsc (allowJs off) ignores the copied `.js` handlers.

## Env-var split (coherent, expected)
- Client needs build-time `VITE_*` vars; server keeps original `NEXT_PUBLIC_*` (+ service-role). Duplication of URL/anon key across the two is inherent to Vite+Express, not a bug.

## Scope discipline
- These imports are billed import-free / "don't over-build." Copied code keeps its pre-existing bugs (e.g. a `const` declared in `try` used in `catch`; a weak `secret !== env` auth check). Fixing pre-existing bugs is **out of scope** — stay faithful, just flag security-relevant ones to the user.
