import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { authControllers } from "../controllers/auth.js";
import { careControllers } from "../controllers/care.js";
import { readingControllers } from "../controllers/readings.js";
import { reportController, trendController } from "../controllers/reports.js";
import { sendError } from "../middleware/errors.js";
import { activeAccount, patientOnly } from "../middleware/account.js";
import { authenticated } from "../middleware/session.js";

export function apiRoutes(db, config, today, reportCache) {
  const router = Router();
  const requireSession = authenticated(config);
  const auth = authControllers(db, config);
  const requireAccount = activeAccount(db);
  const care = careControllers(db);
  const readings = readingControllers(db, today);
  const authLimit = (skipSuccessfulRequests) =>
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 20,
      standardHeaders: "draft-8",
      legacyHeaders: false,
      skipSuccessfulRequests,
      handler: (_req, res) =>
        sendError(
          res,
          429,
          "AUTH_RATE_LIMIT",
          "Too many attempts. Please try again later.",
        ),
    });

  router.get("/health", async (_req, res) => {
    try {
      await db.query("SELECT 1");
      res.json({ data: { status: "ok" } });
    } catch {
      sendError(
        res,
        503,
        "DATABASE_UNAVAILABLE",
        "Service is temporarily unavailable.",
      );
    }
  });

  router.post("/auth/register", authLimit(false), auth.register);
  router.post("/auth/login", authLimit(true), auth.login);
  router.post("/auth/logout", auth.logout);
  router.get("/auth/me", requireSession, auth.me);

  router.use("/readings", requireSession, requireAccount, patientOnly);
  router.route("/readings").get(readings.list).post(readings.create);
  router
    .route("/readings/:id")
    .get(readings.get)
    .patch(readings.edit)
    .delete(readings.remove);

  router.use("/care", requireSession, requireAccount);
  router.get("/care/assignments", care.list);
  router.post("/care/assignments", patientOnly, care.grant);
  router.delete("/care/assignments/:doctorId", patientOnly, care.revoke);

  router.use("/reports", requireSession, requireAccount);
  router.get("/reports/trends", trendController(db, today, reportCache));
  for (const kind of ["daily", "mtd", "monthly"]) {
    router.get(
      `/reports/${kind}`,
      reportController(db, today, kind, reportCache),
    );
  }

  router.use((_req, res) =>
    sendError(res, 404, "NOT_FOUND", "API endpoint not found."),
  );
  return router;
}
