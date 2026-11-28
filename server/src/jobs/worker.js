import { createServer } from "node:http";
import { createPool } from "../config/database.js";
import { readConfig } from "../config/env.js";
import {
  configureSchedule,
  readReminderOptions,
  startReminderWorker,
  withReminderQueue,
} from "./queue.js";
import { reminderDate, reminderLog } from "./reminders.js";

const config = readConfig();
const options = readReminderOptions();
const db = createPool(config.databaseUrl);
let runtime, health, stopping;
let lastConnectionWarning = 0;

function safeError(error) {
  return /^[A-Z0-9_]+$/i.test(error?.code ?? "")
    ? error.code
    : "REMINDER_ERROR";
}

async function stop() {
  if (stopping) return;
  stopping = true;
  health?.close();
  try {
    await runtime?.close();
  } finally {
    await db.end();
  }
}

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(
    signal,
    () =>
      void stop().catch((error) => {
        reminderLog(null, null, {
          status: "shutdown_failed",
          error: safeError(error),
        });
        process.exitCode = 1;
      }),
  );
}

try {
  await db.query("SELECT 1 FROM reminder_runs LIMIT 0");
  await withReminderQueue(config, (queue) =>
    configureSchedule(queue, config.timezone, options),
  );
  if (!stopping) {
    runtime = startReminderWorker(db, config, options);
    runtime.worker.on("completed", (job, { date, ...outcome }) =>
      reminderLog(job.id, date, outcome),
    );
    runtime.worker.on("failed", (job, error) => {
      let date;
      try {
        if (job) date = reminderDate(job, config.timezone);
      } catch {
        /* Invalid jobs have no scheduled date. */
      }
      reminderLog(job?.id, date, {
        status:
          job && job.attemptsMade < job.opts.attempts ? "retrying" : "failed",
        attemptsMade: job?.attemptsMade ?? 0,
        eligibleAccounts: 0,
        reminderRecords: 0,
        error: safeError(error),
      });
    });
    runtime.worker.on("error", (error) => {
      if (Date.now() - lastConnectionWarning < 60_000) return;
      lastConnectionWarning = Date.now();
      reminderLog(null, null, {
        status: "worker_error",
        error: safeError(error),
      });
    });
    await runtime.worker.waitUntilReady();
    if (options.healthPort && !stopping) {
      health = createServer((_req, res) => {
        res.writeHead(runtime.isReady() && !stopping ? 200 : 503).end();
      });
      health.listen(options.healthPort, "127.0.0.1");
    }
    if (!stopping)
      reminderLog(null, null, {
        status: "worker_ready",
        scheduling: options.enabled,
      });
  }
} catch (error) {
  if (!stopping) {
    reminderLog(null, null, {
      status: "startup_failed",
      error: safeError(error),
    });
    process.exitCode = 1;
    await stop();
  }
}
