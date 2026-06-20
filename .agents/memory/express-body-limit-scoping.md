---
name: Express route-scoped body limits
description: Why a per-route large JSON limit needs the global json parser bypassed for that path.
---

A global `app.use(express.json())` parses the body of **every** matching request before any
route handler (and before any route-level `express.json({ limit })`) runs. So if you mount a
route-level parser with a bigger limit, the global parser still rejects oversized bodies first
with HTTP 413 — the route-level limit never takes effect.

To keep a large body limit narrowly scoped to one endpoint (instead of raising it app-wide):
bypass the global parser for that path and let the route-level parser handle it, e.g.
`app.use((req,res,next) => req.path === "/api/foo" ? next() : defaultJson(req,res,next))`,
then mount `express.json({ limit: "25mb" })` on just that route.

**Why:** raising the global limit broadens DoS/large-body exposure across all endpoints; a base64
audio upload route needed ~25mb while everything else should stay at the 100kb default.
