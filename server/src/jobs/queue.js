import { Queue, Worker } from "bullmq";
import Redis from "ioredis";
import { z } from "zod";
import { recordReminderRun, reminderDate, reminderName } from "./reminders.js";

export const reminderQueueName = "sweety-reminders";

export function readReminderOptions(env = process.env) {
  const settings = z
    .object({
      REMINDER_ENABLED: z.stringbool().default(true),
      REMINDER_CRON: z.string().trim().min(1).default("0 21 * * *"),
      REMINDER_ATTEMPTS: z.coerce.number().int().min(1).max(10).default(3),
      REMINDER_CONCURRENCY: z.coerce.number().int().min(1).max(20).default(1),
      REMINDER_HEALTH_PORT: z.preprocess(
        (value) => (value === "" ? undefined : value),
        z.coerce.number().int().min(1).max(65535).optional(),
      ),
    })
    .safeParse(env);
  if (!settings.success) {
    throw new Error(
      "Check reminder settings: " +
        settings.error.issues.map(({ path }) => path[0]).join(", "),
    );
  }
  const values = settings.data;
  return {
    enabled: values.REMINDER_ENABLED,
    cron: values.REMINDER_CRON,
    attempts: values.REMINDER_ATTEMPTS,
    concurrency: values.REMINDER_CONCURRENCY,
    healthPort: values.REMINDER_HEALTH_PORT,
  };
}

function queueRedis(url, worker) {
  if (!url)
    throw new Error(
      "Set REDIS_URL for the reminder worker or manual queue command.",
    );
  const connection = new Redis(url, {
    lazyConnect: true,
    connectTimeout: 2500,
    maxRetriesPerRequest: worker ? null : 1,
    retryStrategy: (attempt) => Math.min(attempt * 250, 5000),
  });
  connection.on("error", () => {});
  return connection;
}

function jobOptions(options) {
  return {
    attempts: options.attempts,
    backoff: { type: "exponential", delay: 1000 },
    removeOnComplete: { age: 7 * 24 * 3600, count: 500 },
    removeOnFail: { age: 30 * 24 * 3600, count: 1000 },
  };
}

export async function withReminderQueue(
  config,
  work,
  name = reminderQueueName,
) {
  const connection = queueRedis(config.redisUrl, false);
  let queue;
  try {
    await connection.connect();
    queue = new Queue(name, { connection });
    return await work(queue);
  } finally {
    try {
      await queue?.close();
    } finally {
      connection.disconnect();
    }
  }
}

export function configureSchedule(queue, timezone, options) {
  if (!options.enabled) return queue.removeJobScheduler(reminderName);
  return queue.upsertJobScheduler(
    reminderName,
    { pattern: options.cron, tz: timezone },
    {
      name: reminderName,
      data: {},
      opts: jobOptions(options),
    },
  );
}

export function enqueueReminder(queue, date, options) {
  return queue.add(
    reminderName,
    { date },
    { ...jobOptions(options), jobId: `manual-${date}` },
  );
}

export function startReminderWorker(
  db,
  config,
  options,
  name = reminderQueueName,
) {
  const connection = queueRedis(config.redisUrl, true);
  const worker = new Worker(
    name,
    async (job) => {
      if (job.name !== reminderName) throw new Error("Unknown reminder job.");
      const date = reminderDate(job, config.timezone);
      return { date, ...(await recordReminderRun(db, date)) };
    },
    { connection, concurrency: options.concurrency },
  );
  worker.on("error", () => {});
  return {
    worker,
    isReady: () => connection.status === "ready" && worker.isRunning(),
    close: async () => {
      try {
        await worker.close();
      } finally {
        connection.disconnect();
      }
    },
  };
}
