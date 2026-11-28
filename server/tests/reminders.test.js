import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { after, before, test } from "node:test";
import { setTimeout } from "node:timers/promises";
import { createPool } from "../src/config/database.js";
import "../src/config/env.js";
import {
  configureSchedule,
  enqueueReminder,
  readReminderOptions,
  startReminderWorker,
  withReminderQueue,
} from "../src/jobs/queue.js";
import {
  recordReminderRun,
  reminderDate,
  reminderName,
} from "../src/jobs/reminders.js";
import { localDate } from "../src/utils/dates.js";

const testDatabase = process.env.TEST_DATABASE_URL;
const nameOf = (url) =>
  url ? decodeURIComponent(new URL(url).pathname.slice(1)) : "";
if (
  !/^[\w]+_test$/.test(nameOf(testDatabase)) ||
  nameOf(testDatabase) === nameOf(process.env.DATABASE_URL)
) {
  throw new Error(
    "TEST_DATABASE_URL must point to a separate database ending in _test.",
  );
}
const schema = "reminders_" + randomUUID().replaceAll("-", "");
const admin = createPool(testDatabase);
const db = createPool(testDatabase, { options: "-c search_path=" + schema });
const config = {
  redisUrl: process.env.TEST_REDIS_URL,
  timezone: "Asia/Kolkata",
};
const options = readReminderOptions({});
const fixtureDate = "2025-02-10";
let schemaCreated = false;

before(async () => {
  const {
    rows: [database],
  } = await admin.query("SELECT current_database() AS name");
  assert.equal(database.name, nameOf(testDatabase));
  await admin.query(`CREATE SCHEMA "${schema}"`);
  schemaCreated = true;
  await db.query(
    await readFile(
      new URL("../src/database/schema.sql", import.meta.url),
      "utf8",
    ),
  );
});

after(async () => {
  await db.end();
  try {
    if (schemaCreated) await admin.query(`DROP SCHEMA "${schema}" CASCADE`);
  } finally {
    await admin.end();
  }
});

test("reminder dates follow the configured timezone at a UTC day boundary", () => {
  const scheduledAt = Date.parse("2025-02-10T19:00:00Z");
  assert.equal(
    reminderDate({ opts: { prevMillis: scheduledAt } }, "Asia/Kolkata"),
    "2025-02-11",
  );
  assert.equal(
    reminderDate({ opts: { prevMillis: scheduledAt } }, "UTC"),
    "2025-02-10",
  );
  assert.equal(
    reminderDate({ data: { date: fixtureDate } }, "UTC"),
    fixtureDate,
  );
});

test("counts patients with zero through three readings, excludes four and doctors, and records only once", async () => {
  for (let count = 0; count <= 5; count++) {
    const {
      rows: [user],
    } = await db.query(
      "INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING id",
      [
        "Fixture account",
        `reminder-${count}@example.test`,
        "fixture-hash",
        count === 5 ? "doctor" : "patient",
      ],
    );
    for (let slot = 1; slot <= Math.min(count, 4); slot++) {
      if (count === 5) break;
      await db.query(
        "INSERT INTO readings (user_id, reading_date, time_slot, glucose_value) VALUES ($1, $2, $3, $4)",
        [user.id, fixtureDate, slot, 110],
      );
    }
  }
  const outcomes = await Promise.all([
    recordReminderRun(db, fixtureDate),
    recordReminderRun(db, fixtureDate),
  ]);
  assert.deepEqual(
    outcomes.find(({ status }) => status === "completed"),
    { status: "completed", eligibleAccounts: 5, reminderRecords: 4 },
  );
  assert.deepEqual(
    outcomes.find(({ status }) => status === "duplicate"),
    { status: "duplicate", eligibleAccounts: 5, reminderRecords: 0 },
  );
  const {
    rows: [stored],
  } = await db.query(
    "SELECT evaluated_count, reminder_count FROM reminder_runs WHERE run_date = $1",
    [fixtureDate],
  );
  assert.deepEqual(stored, { evaluated_count: 5, reminder_count: 4 });
});

async function completedJob(queue, id) {
  for (let attempt = 0; attempt < 80; attempt++) {
    const job = await queue.getJob(id);
    const state = await job?.getState();
    if (state === "completed") return job;
    assert.notEqual(state, "failed");
    await setTimeout(100);
  }
  assert.fail("Reminder job did not finish.");
}

test(
  "BullMQ schedules once, runs, retries, deduplicates, and resumes pending work after restart",
  { skip: !config.redisUrl, timeout: 25_000 },
  async () => {
    const queueName = "sweety-test-" + schema;
    const retryDate = "2025-02-11";
    let attempts = 0;
    const retryingDb = {
      query: (...args) => {
        if (args[1]?.[0] === retryDate && attempts++ === 0)
          throw new Error("Fixture transient error");
        return db.query(...args);
      },
    };
    await withReminderQueue(
      config,
      async (queue) => {
        const runtime = startReminderWorker(
          retryingDb,
          config,
          options,
          queueName,
        );
        try {
          await runtime.worker.waitUntilReady();
          const schedule = { ...options, cron: "*/2 * * * * *" };
          const completion = once(runtime.worker, "completed");
          await configureSchedule(queue, config.timezone, schedule);
          await configureSchedule(queue, config.timezone, schedule);
          const schedulers = await queue.getJobSchedulers();
          assert.equal(schedulers.length, 1);
          assert.equal(schedulers[0].tz, config.timezone);
          const [job, result] = await Promise.race([
            completion,
            setTimeout(8500, [], { ref: false }),
          ]);
          assert.ok(job, "Scheduled reminder did not run.");
          assert.equal(job.name, reminderName);
          assert.equal(
            result.date,
            localDate(config.timezone, new Date(job.opts.prevMillis)),
          );
          await configureSchedule(queue, config.timezone, {
            ...options,
            enabled: false,
          });

          const first = await enqueueReminder(queue, retryDate, options);
          const second = await enqueueReminder(queue, retryDate, options);
          assert.equal(second.id, first.id);
          const retried = await completedJob(queue, first.id);
          assert.equal(retried.attemptsMade, 2);
          assert.equal(retried.returnvalue.status, "completed");
        } finally {
          await runtime.close();
        }

        const pending = await enqueueReminder(queue, "2025-02-12", options);
        assert.equal(await pending.getState(), "waiting");
        const restarted = startReminderWorker(db, config, options, queueName);
        try {
          await restarted.worker.waitUntilReady();
          assert.equal(
            (await completedJob(queue, pending.id)).returnvalue.status,
            "completed",
          );
        } finally {
          await restarted.close();
          await queue.obliterate({ force: true });
        }
      },
      queueName,
    );
  },
);

test("manual reminder producer reports an unavailable Redis without scheduling anything", async () => {
  await assert.rejects(
    withReminderQueue({ ...config, redisUrl: "redis://127.0.0.1:1" }, () =>
      assert.fail("Should never connect to this test endpoint."),
    ),
  );
});
