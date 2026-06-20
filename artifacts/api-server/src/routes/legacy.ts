// @ts-nocheck
// AUTO-GENERATED legacy API router (migrated from Next.js pages/api). Do not edit by hand.
import { Router } from "express";

import h0 from "../legacy/pages/api/portfolio-snapshot-backfill.js";
import h1 from "../legacy/pages/api/backfill-wealth-history.js";
import h2 from "../legacy/pages/api/telegram/test-webhook.js";
import h3 from "../legacy/pages/api/debug-daily-spending.js";
import h4 from "../legacy/pages/api/telegram/disconnect.js";
import h5 from "../legacy/pages/api/insert-transaction.js";
import h6 from "../legacy/pages/api/portfolio-snapshot.js";
import h7 from "../legacy/pages/api/validate-snapshots.js";
import h8 from "../legacy/pages/api/dashboard-summary.js";
import h9 from "../legacy/pages/api/fx-rates-backfill.js";
import h10 from "../legacy/pages/api/chat/process-job.js";
import h11 from "../legacy/pages/api/telegram/connect.js";
import h12 from "../legacy/pages/api/telegram/webhook.js";
import h13 from "../legacy/pages/api/trigger-snapshot.js";
import h14 from "../legacy/pages/api/check-structure.js";
import h15 from "../legacy/pages/api/clear-snapshots.js";
import h16 from "../legacy/pages/api/cron/ai-refresh.js";
import h17 from "../legacy/pages/api/debug-snapshots.js";
import h18 from "../legacy/pages/api/reset-snapshots.js";
import h19 from "../legacy/pages/api/telegram/status.js";
import h20 from "../legacy/pages/api/dashboard-data.js";
import h21 from "../legacy/pages/api/copilot-token.js";
import h22 from "../legacy/pages/api/trade-matches.js";
import h23 from "../legacy/pages/api/transactions.js";
import h24 from "../legacy/pages/api/ai-insights.js";
import h25 from "../legacy/pages/api/fee-summary.js";
import h26 from "../legacy/pages/api/models/test.js";
import h27 from "../legacy/pages/api/chat/async.js";
import h28 from "../legacy/pages/api/chat-debug.js";
import h29 from "../legacy/pages/api/portfolios.js";
import h30 from "../legacy/pages/api/wipe-cache.js";
import h31 from "../legacy/pages/api/ai-status.js";
import h32 from "../legacy/pages/api/snapshots.js";
import h33 from "../legacy/pages/api/activity.js";
import h34 from "../legacy/pages/api/ai-proxy.js";
import h35 from "../legacy/pages/api/settings.js";
import h36 from "../legacy/pages/api/fx-live.js";
import h37 from "../legacy/pages/api/test-db.js";
import h38 from "../legacy/pages/api/models.js";
import h39 from "../legacy/pages/api/prices.js";
import h40 from "../legacy/pages/api/stocks.js";
import h41 from "../legacy/pages/api/goals.js";
import h42 from "../legacy/pages/api/write.js";
import h43 from "../legacy/pages/api/chat.js";
import h44 from "../legacy/pages/api/data.js";
import h45 from "../legacy/pages/api/sql.js";
import h46 from "../legacy/pages/api/portfolio/[id].js";
import h47 from "../legacy/pages/api/activity/[id].js";
import h48 from "../legacy/pages/api/chat/job/[id].js";
import h49 from "../legacy/pages/api/assistant/chat.js";

const legacyRouter = Router();

function wrap(handler) {
  return async (req, res, next) => {
    try {
      if (req.params && Object.keys(req.params).length) {
        const merged = { ...req.query, ...req.params };
        Object.defineProperty(req, "query", { value: merged, configurable: true, writable: true });
      }
      await handler(req, res);
    } catch (err) {
      next(err);
    }
  };
}

legacyRouter.all("/portfolio-snapshot-backfill", wrap(h0)); // portfolio-snapshot-backfill
legacyRouter.all("/backfill-wealth-history", wrap(h1)); // backfill-wealth-history
legacyRouter.all("/telegram/test-webhook", wrap(h2)); // telegram/test-webhook
legacyRouter.all("/debug-daily-spending", wrap(h3)); // debug-daily-spending
legacyRouter.all("/telegram/disconnect", wrap(h4)); // telegram/disconnect
legacyRouter.all("/insert-transaction", wrap(h5)); // insert-transaction
legacyRouter.all("/portfolio-snapshot", wrap(h6)); // portfolio-snapshot
legacyRouter.all("/validate-snapshots", wrap(h7)); // validate-snapshots
legacyRouter.all("/dashboard-summary", wrap(h8)); // dashboard-summary
legacyRouter.all("/fx-rates-backfill", wrap(h9)); // fx-rates-backfill
legacyRouter.all("/chat/process-job", wrap(h10)); // chat/process-job
legacyRouter.all("/telegram/connect", wrap(h11)); // telegram/connect
legacyRouter.all("/telegram/webhook", wrap(h12)); // telegram/webhook
legacyRouter.all("/trigger-snapshot", wrap(h13)); // trigger-snapshot
legacyRouter.all("/check-structure", wrap(h14)); // check-structure
legacyRouter.all("/clear-snapshots", wrap(h15)); // clear-snapshots
legacyRouter.all("/cron/ai-refresh", wrap(h16)); // cron/ai-refresh
legacyRouter.all("/debug-snapshots", wrap(h17)); // debug-snapshots
legacyRouter.all("/reset-snapshots", wrap(h18)); // reset-snapshots
legacyRouter.all("/telegram/status", wrap(h19)); // telegram/status
legacyRouter.all("/dashboard-data", wrap(h20)); // dashboard-data
legacyRouter.all("/copilot-token", wrap(h21)); // copilot-token
legacyRouter.all("/trade-matches", wrap(h22)); // trade-matches
legacyRouter.all("/transactions", wrap(h23)); // transactions
legacyRouter.all("/ai-insights", wrap(h24)); // ai-insights
legacyRouter.all("/fee-summary", wrap(h25)); // fee-summary
legacyRouter.all("/models/test", wrap(h26)); // models/test
legacyRouter.all("/chat/async", wrap(h27)); // chat/async
legacyRouter.all("/chat-debug", wrap(h28)); // chat-debug
legacyRouter.all("/portfolios", wrap(h29)); // portfolios
legacyRouter.all("/wipe-cache", wrap(h30)); // wipe-cache
legacyRouter.all("/ai-status", wrap(h31)); // ai-status
legacyRouter.all("/snapshots", wrap(h32)); // snapshots
legacyRouter.all("/activity", wrap(h33)); // activity
legacyRouter.all("/ai-proxy", wrap(h34)); // ai-proxy
legacyRouter.all("/settings", wrap(h35)); // settings
legacyRouter.all("/fx-live", wrap(h36)); // fx-live
legacyRouter.all("/test-db", wrap(h37)); // test-db
legacyRouter.all("/models", wrap(h38)); // models
legacyRouter.all("/prices", wrap(h39)); // prices
legacyRouter.all("/stocks", wrap(h40)); // stocks
legacyRouter.all("/goals", wrap(h41)); // goals
legacyRouter.all("/write", wrap(h42)); // write
legacyRouter.all("/chat", wrap(h43)); // chat
legacyRouter.all("/data", wrap(h44)); // data
legacyRouter.all("/sql", wrap(h45)); // sql
legacyRouter.all("/portfolio/:id", wrap(h46)); // portfolio/[id]
legacyRouter.all("/activity/:id", wrap(h47)); // activity/[id]
legacyRouter.all("/chat/job/:id", wrap(h48)); // chat/job/[id]
legacyRouter.all("/assistant/chat", wrap(h49)); // assistant/chat

export default legacyRouter;
