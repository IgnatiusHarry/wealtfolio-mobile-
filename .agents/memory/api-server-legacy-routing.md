---
name: api-server legacy routing
description: How the migrated Next.js pages/api routes are wired into Express, and how to add new ones.
---
`artifacts/api-server/src/routes/legacy.ts` maps each `src/legacy/pages/api/**` file to an Express route. Its header says "AUTO-GENERATED ... Do not edit by hand", but there is NO generator script in the repo — it was produced once during the Next.js→Express migration.

**Why:** You cannot regenerate it. Adding or renaming a `pages/api` file requires manually appending BOTH the `import hN from "../legacy/pages/api/<path>.js"` line and the matching `legacyRouter.all("/<path>", wrap(hN)); // <path>` line.

**How to apply:** To add an endpoint, create the handler as a default-exported `withAuth(handler, { requireAuth, allowedMethods })`, then hand-edit legacy.ts. Top-level `pages/api/*.js` files import libs via `../../lib/`; nested dirs (e.g. `assistant/`, `telegram/`) use `../../../lib/`. The route adapter merges `req.params` into `req.query` so `[id]` → `:id` handlers reading `req.query.id` keep working.
