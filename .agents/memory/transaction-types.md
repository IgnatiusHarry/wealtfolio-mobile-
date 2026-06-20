---
name: Transaction type values
description: Canonical transaction.type enum used across the Quantfolio/WealthFolio DB and web dashboard.
---
The Supabase `transactions.type` column and the web dashboard treat cash transactions as `inflow` / `outflow` and trades as `buy` / `sell`. A few components have a loose `income`/`expense` fallback, but the primary views (DailyCashFlow, SpendingSummary, HoldingsPage, PerformancePage) and the Telegram parser (`telegramParser.js`) key off `inflow`/`outflow`.

**Why:** Any client that writes `income`/`expense` inserts rows the main dashboard charts silently ignore. The mobile app originally used income/expense and had to be corrected to inflow/outflow.

**How to apply:** When writing transactions from any new client/endpoint, store the type as `inflow`/`outflow`/`buy`/`sell`. User-facing display labels (e.g. "Income"/"Expense") can differ, but the stored id must be canonical.
