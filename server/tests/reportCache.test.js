import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout } from "node:timers/promises";
import { randomUUID } from "node:crypto";
import Redis from "ioredis";
import { createReportCache, readReport } from "../src/services/reportCache.js";

test("an overlapping report cannot overwrite the cache version selected after a reading write", async () => {
  let version = "first";
  const db = { query: async () => ({ rows: [{ report_version: version }] }) };
  const values = new Map();
  const cache = createReportCache(
    {
      get: async (key) => values.get(key) ?? null,
      set: async (key, value) => values.set(key, value),
    },
    300,
  );
  let started, finish;
  const hasStarted = new Promise((resolve) => {
    started = resolve;
  });
  const oldReport = new Promise((resolve) => {
    finish = resolve;
  });
  const load = (fn) => readReport(db, cache, 15, "mtd", "2026-10-15", fn);
  const older = load(() => {
    started();
    return oldReport;
  });
  await hasStarted;
  version = "second";
  const latest = { statistics: { count: 1 } };
  assert.deepEqual(await load(() => latest), latest);
  finish({ statistics: { count: 0 } });
  await older;
  assert.deepEqual(
    await load(() => assert.fail("Expected a cache hit")),
    latest,
  );
});

test("report loading falls back to PostgreSQL after cache reads or writes fail", async () => {
  const db = { query: async () => ({ rows: [{ report_version: "current" }] }) };
  let failedOperations = 0;
  const fail = async () => {
    throw new Error("Redis offline");
  };
  const cache = createReportCache({ get: fail, set: fail }, 300, () => {
    failedOperations++;
  });
  const latest = { statistics: { count: 2 } };
  assert.deepEqual(
    await readReport(db, cache, 15, "daily", "2026-10-15", () => latest),
    latest,
  );
  assert.equal(failedOperations, 2);
});

test(
  "Redis expires the configured lifetime and reloads the next request",
  { skip: !process.env.TEST_REDIS_URL },
  async () => {
    const redis = new Redis(process.env.TEST_REDIS_URL, {
      lazyConnect: true,
      connectTimeout: 2000,
    });
    redis.on("error", () => {});
    const cache = createReportCache(redis, 1);
    const version = { report_version: randomUUID() };
    const db = { query: async () => ({ rows: [version] }) };
    let loads = 0;
    const read = () =>
      readReport(db, cache, 1, "daily", "2026-11-28", () => ++loads);
    try {
      await redis.connect();
      assert.equal(await read(), 1);
      assert.equal(await read(), 1);
      await setTimeout(1100);
      assert.equal(await read(), 2);
    } finally {
      cache.close();
    }
  },
);
