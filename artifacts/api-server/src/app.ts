import express, { type Express } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import router from "./routes";
import { logger } from "./lib/logger";

const app: Express = express();

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
app.use(cors());
// Keep the default (100kb) JSON limit for every route EXCEPT the voice
// endpoint, which carries base64-encoded audio. That route parses its own
// body with a larger, route-scoped limit (see routes/assistant.ts), so the
// large-body policy stays narrowly scoped instead of applying app-wide.
const defaultJson = express.json();
app.use((req, res, next) =>
  req.path === "/api/assistant/voice" ? next() : defaultJson(req, res, next),
);
app.use(express.urlencoded({ extended: true }));

app.use("/api", router);

export default app;
