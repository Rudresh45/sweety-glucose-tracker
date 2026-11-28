import { fileURLToPath } from "node:url";
import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { errorHandler } from "./middleware/errors.js";
import { csrfProtected } from "./middleware/session.js";
import { apiRoutes } from "./routes/api.js";
import { localDate } from "./utils/dates.js";

export function createApp({
  db,
  config,
  reportCache,
  clock = () => new Date(),
}) {
  const app = express();
  const today = () => localDate(config.timezone, clock());
  app.disable("x-powered-by");
  app.set("trust proxy", config.trustProxy);
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: { upgradeInsecureRequests: config.production ? [] : null },
      },
      strictTransportSecurity: config.production,
    }),
  );
  app.use(
    "/api",
    (_req, res, next) => {
      res.set("Cache-Control", "no-store");
      next();
    },
    cors({
      origin: config.origin,
      credentials: true,
      allowedHeaders: ["Content-Type", "X-Sweety-Request"],
    }),
    csrfProtected(config),
    express.json({ limit: "16kb" }),
    cookieParser(),
    apiRoutes(db, config, today, reportCache),
  );

  if (config.production) {
    const dist = fileURLToPath(new URL("../../client/dist/", import.meta.url));
    app.use(express.static(dist, { index: false }));
    app.get("/{*path}", (_req, res) =>
      res.sendFile("index.html", { root: dist }),
    );
  }
  app.use(errorHandler);
  return app;
}
