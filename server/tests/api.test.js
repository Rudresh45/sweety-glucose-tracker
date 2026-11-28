import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { after, before, test } from "node:test";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import Redis from "ioredis";
import request from "supertest";
import { createApp } from "../src/app.js";
import { createPool } from "../src/config/database.js";
import { readConfig } from "../src/config/env.js";
import { createReportCache } from "../src/services/reportCache.js";

const databaseUrl = process.env.TEST_DATABASE_URL;
if (!databaseUrl)
  throw new Error(
    "Set TEST_DATABASE_URL to a separate database ending in _test.",
  );
const testDatabase = decodeURIComponent(new URL(databaseUrl).pathname.slice(1));
const mainDatabase = process.env.DATABASE_URL
  ? decodeURIComponent(new URL(process.env.DATABASE_URL).pathname.slice(1))
  : "";
if (!/^[\w]+_test$/.test(testDatabase) || testDatabase === mainDatabase) {
  throw new Error(
    "TEST_DATABASE_URL must target a separate database ending in _test.",
  );
}

const schema = `sweety_${randomUUID().replaceAll("-", "")}`;
const admin = createPool(databaseUrl);
const db = createPool(databaseUrl, { options: `-c search_path=${schema}` });
const config = readConfig({
  DATABASE_URL: databaseUrl,
  JWT_SECRET: "test-only-secret-at-least-32-characters",
  APP_TIMEZONE: "Asia/Kolkata",
  NODE_ENV: "test",
});
const clock = () => new Date("2026-10-14T20:00:00Z"); // October 15 in Asia/Kolkata.
const redis = process.env.TEST_REDIS_URL
  ? new Redis(process.env.TEST_REDIS_URL, {
      lazyConnect: true,
      connectTimeout: 2000,
    })
  : undefined;
redis?.on("error", () => {});
const reportCache = redis && createReportCache(redis, 10);
const app = createApp({ db, config, clock, reportCache });
const api = request(app);
const account = {
  name: "Avery Morgan",
  email: "avery@example.test",
  password: "LocalTest2026!",
};
const other = { ...account, name: "Jordan Lee", email: "jordan@example.test" };
const registration = (user = account) => ({
  ...user,
  confirmPassword: user.password,
});
const credentials = ({ email, password } = account) => ({ email, password });
const write = (agent, method, url, data) =>
  agent[method](`/api${url}`).set("X-Sweety-Request", "1").send(data);
const logIn = (agent, user) =>
  write(agent, "post", "/auth/login", credentials(user));
const add = (agent, date, slot, glucose) =>
  write(agent, "post", "/readings", { date, slot, glucose });
const avery = request.agent(app);
const jordan = request.agent(app);
let schemaCreated = false;
let readingId;

before(async () => {
  await redis?.connect();
  const {
    rows: [current],
  } = await admin.query("SELECT current_database() AS name");
  assert.equal(current.name, testDatabase);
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
  reportCache?.close();
  await db.end();
  try {
    if (schemaCreated) await admin.query(`DROP SCHEMA "${schema}" CASCADE`);
  } finally {
    await admin.end();
  }
});

test("health responds when PostgreSQL is ready", async () => {
  await api.get("/api/health").expect(200, { data: { status: "ok" } });
});

test("registers, normalizes the email, hashes the password and returns only public fields", async () => {
  const { body } = await write(api, "post", "/auth/register", {
    ...registration(),
    email: " AVERY@Example.Test ",
  }).expect(201);
  assert.deepEqual(body.data.user, {
    id: body.data.user.id,
    name: account.name,
    email: account.email,
  });
  const {
    rows: [stored],
  } = await db.query("SELECT password_hash FROM users WHERE id = $1", [
    body.data.user.id,
  ]);
  assert.notEqual(stored.password_hash, account.password);
  assert.equal(
    await bcrypt.compare(account.password, stored.password_hash),
    true,
  );
  await write(api, "post", "/auth/register", registration(other)).expect(201);
});

test("rejects duplicate email and invalid registration fields", async () => {
  const { body } = await write(
    api,
    "post",
    "/auth/register",
    registration(),
  ).expect(409);
  assert.equal(body.error.code, "EMAIL_EXISTS");
  const invalid = await write(api, "post", "/auth/register", {
    ...registration(),
    email: "broken",
    password: "short",
    confirmPassword: "mismatch",
  }).expect(400);
  for (const field of ["email", "password", "confirmPassword"])
    assert.ok(invalid.body.error.fields[field]);
});

test("logs in with an HttpOnly cookie and restores the session", async () => {
  const login = await logIn(avery).expect(200);
  const [cookie] = login.headers["set-cookie"];
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /SameSite=Strict/);
  assert.match(cookie, /Max-Age=43200/);
  const profile = await avery.get("/api/auth/me").expect(200);
  assert.deepEqual(profile.body, login.body);
  assert.equal(profile.body.data.user.email, account.email);
  assert.equal(profile.body.data.timezone, "Asia/Kolkata");
  await logIn(jordan, other).expect(200);
});

test("returns the same generic response for an unknown email and a wrong password", async () => {
  const unknown = await logIn(api, {
    ...account,
    email: "unknown@example.test",
  }).expect(401);
  const wrong = await logIn(api, { ...account, password: "Wrong123!" }).expect(
    401,
  );
  assert.deepEqual(unknown.body, wrong.body);
  assert.equal(wrong.body.error.code, "INVALID_CREDENTIALS");
});

test("rejects unauthorized and expired sessions", async () => {
  for (const path of [
    "/auth/me",
    "/readings",
    "/readings/1",
    "/reports/daily?date=2026-10-15",
  ]) {
    await api.get(`/api${path}`).expect(401);
  }
  await add(api, "2026-10-15", 1, 100).expect(401);
  const expired = jwt.sign({}, config.sessionSecret, {
    issuer: "sweety",
    audience: "sweety-web",
    subject: "1",
    expiresIn: -1,
  });
  await api
    .get("/api/auth/me")
    .set("Cookie", `sweety_session=${expired}`)
    .expect(401);
  await api
    .get("/api/auth/me")
    .set("Cookie", "sweety_session=invalid")
    .expect(401);
});

test("rejects unsafe browser writes and allows the configured origin", async () => {
  await avery.post("/api/readings").send({}).expect(403);
  await avery
    .post("/api/readings")
    .set("X-Sweety-Request", "1")
    .set("Origin", "https://other.example.test")
    .send({})
    .expect(403);
  const allowed = await avery
    .post("/api/readings")
    .set("X-Sweety-Request", "1")
    .set("Origin", config.origin)
    .send({})
    .expect(400);
  assert.equal(allowed.headers["access-control-allow-origin"], config.origin);
});

test("creates a reading and fetches an owned record", async () => {
  const { body, headers } = await add(avery, "2026-10-15", 3, 101).expect(201);
  readingId = body.data.id;
  assert.equal(headers.location, `/api/readings/${readingId}`);
  await avery.get(headers.location).expect(200, {
    data: { id: readingId, date: "2026-10-15", slot: 3, glucose: 101 },
  });
});

for (const [name, slot, glucose, message] of [
  ["missing glucose", 1, undefined, "Please enter a glucose value."],
  ["empty glucose", 1, "", "Please enter a glucose value."],
  [
    "decimal glucose",
    1,
    80.5,
    "Value must be a whole number between 40 and 600 mg/dl.",
  ],
  [
    "out-of-range glucose",
    1,
    601,
    "Value must be a whole number between 40 and 600 mg/dl.",
  ],
  [
    "non-numeric glucose",
    1,
    "banana",
    "Value must be a whole number between 40 and 600 mg/dl.",
  ],
  ["unsupported slot", 5, 100, "Choose a valid time slot."],
]) {
  test(`rejects ${name}`, async () => {
    const { body } = await add(avery, "2026-10-15", slot, glucose).expect(400);
    assert.equal(body.error.message, message);
  });
}

test("rejects future dates, impossible dates, and invalid IDs", async () => {
  const future = await add(avery, "2026-10-16", 1, 100).expect(400);
  assert.equal(future.body.error.message, "Date cannot be in the future.");
  await add(avery, "2026-09-31", 1, 100).expect(400);
  await avery.get("/api/readings/0").expect(400);
  await avery.get("/api/readings/2147483648").expect(400);
  await avery.get("/api/readings/2147483647").expect(404);
});

test("enforces duplicate slots and gives the daily limit precedence once all slots are full", async () => {
  const duplicate = await add(avery, "2026-10-15", 3, 133).expect(409);
  assert.equal(
    duplicate.body.error.message,
    "You already have an After lunch reading for this date.",
  );
  for (const [slot, glucose] of [
    [1, 80],
    [2, 140],
    [4, 100],
  ]) {
    await add(avery, "2026-10-15", slot, glucose).expect(201);
  }
  const full = await add(avery, "2026-10-15", 3, 133).expect(409);
  assert.equal(full.body.error.message, "You can add only 4 readings per day.");
});

test("serializes concurrent slot writes and enforces data constraints in PostgreSQL", async () => {
  const responses = await Promise.all([
    add(avery, "2026-10-14", 2, 118),
    add(avery, "2026-10-14", 2, 119),
  ]);
  assert.deepEqual(responses.map(({ status }) => status).sort(), [201, 409]);
  const user = (await avery.get("/api/auth/me")).body.data.user;
  const insert =
    "INSERT INTO readings (user_id, reading_date, time_slot, glucose_value) VALUES ($1, $2, $3, $4)";
  await assert.rejects(db.query(insert, [user.id, "2026-10-14", 2, 100]), {
    code: "23505",
  });
  await assert.rejects(db.query(insert, [user.id, "2026-10-14", 5, 100]), {
    code: "23514",
  });
  await assert.rejects(db.query(insert, [user.id, "2026-10-14", 1, 601]), {
    code: "23514",
  });
  await assert.rejects(db.query(insert, [2147483647, "2026-10-14", 1, 100]), {
    code: "23503",
  });
  await avery
    .get(
      `/api/readings/${responses.find(({ status }) => status === 201).body.data.id}`,
    )
    .expect(200);
  await write(
    avery,
    "delete",
    `/readings/${responses.find(({ status }) => status === 201).body.data.id}`,
  ).expect(204);
});

test("updates a reading in a full day and excludes its own slot from the conflict checks", async () => {
  const { body } = await write(avery, "patch", `/readings/${readingId}`, {
    glucose: 105,
  }).expect(200);
  assert.deepEqual(body.data, {
    id: readingId,
    date: "2026-10-15",
    slot: 3,
    glucose: 105,
  });
  const duplicate = await write(avery, "patch", `/readings/${readingId}`, {
    slot: 2,
  }).expect(409);
  assert.equal(duplicate.body.error.code, "SLOT_TAKEN");
  await write(avery, "patch", `/readings/${readingId}`, {
    date: "2026-10-16",
  }).expect(400);
});

test("prevents cross-user access and rejects a client-provided user ID", async () => {
  const path = `/readings/${readingId}`;
  await jordan.get(`/api${path}`).expect(404);
  await write(jordan, "patch", path, { glucose: 110 }).expect(404);
  await write(jordan, "delete", path).expect(404);
  await jordan.get("/api/readings").expect(200, { data: [] });
  await write(jordan, "post", "/readings", {
    date: "2026-10-15",
    slot: 3,
    glucose: 99,
    userId: 1,
  }).expect(400);
  await add(jordan, "2026-10-15", 3, 550).expect(201);
});

test("calculates the daily report and orders details by slot", async () => {
  const {
    body: { data },
  } = await avery.get("/api/reports/daily?date=2026-10-15").expect(200);
  assert.deepEqual(data.statistics, {
    highest: 140,
    lowest: 80,
    average: 106.3,
    count: 4,
  });
  assert.deepEqual(data.period, { from: "2026-10-15", to: "2026-10-15" });
  assert.deepEqual(
    data.readings.map(({ slot }) => slot),
    [1, 2, 3, 4],
  );
});

test("calculates inclusive month-to-date stats and lists filtered history in order", async () => {
  await add(avery, "2026-10-01", 1, 90).expect(201);
  await add(avery, "2026-09-30", 1, 126).expect(201);
  const early = await avery.get("/api/reports/mtd?date=2026-10-01").expect(200);
  assert.deepEqual(early.body.data.statistics, {
    highest: 90,
    lowest: 90,
    average: 90,
    count: 1,
  });
  const {
    body: { data },
  } = await avery.get("/api/reports/mtd?date=2026-10-15").expect(200);
  assert.deepEqual(data.period, { from: "2026-10-01", to: "2026-10-15" });
  assert.deepEqual(data.statistics, {
    highest: 140,
    lowest: 80,
    average: 103,
    count: 5,
  });
  const history = await avery.get("/api/readings?slot=1").expect(200);
  assert.deepEqual(
    history.body.data.map(({ date }) => date),
    ["2026-10-15", "2026-10-01", "2026-09-30"],
  );
  const filtered = await avery
    .get("/api/readings?date=2026-10-15&slot=3")
    .expect(200);
  assert.deepEqual(
    filtered.body.data.map(({ id }) => id),
    [readingId],
  );
});

test("calculates the entire previous calendar month", async () => {
  await add(avery, "2026-09-01", 4, 90).expect(201);
  await add(avery, "2026-08-31", 1, 420).expect(201);
  const {
    body: { data },
  } = await avery.get("/api/reports/monthly?date=2026-10-15").expect(200);
  assert.deepEqual(data.period, { from: "2026-09-01", to: "2026-09-30" });
  assert.deepEqual(data.statistics, {
    highest: 126,
    lowest: 90,
    average: 108,
    count: 2,
  });
});

test("returns null metrics and no details for an empty daily report", async () => {
  const {
    body: { data },
  } = await jordan.get("/api/reports/daily?date=2026-10-14").expect(200);
  assert.deepEqual(data.statistics, {
    highest: null,
    lowest: null,
    average: null,
    count: 0,
  });
  assert.deepEqual(data.readings, []);
  const emptyMonth = await jordan
    .get("/api/reports/monthly?date=2026-10-14")
    .expect(200);
  assert.equal(emptyMonth.body.data.statistics.count, 0);
});

test("handles leap February and the January-to-December boundary", async () => {
  await add(avery, "2024-02-29", 1, 111).expect(201);
  await add(avery, "2025-02-29", 1, 111).expect(400);
  await add(avery, "2025-12-31", 1, 112).expect(201);
  const leap = await avery
    .get("/api/reports/monthly?date=2024-03-10")
    .expect(200);
  assert.deepEqual(leap.body.data.period, {
    from: "2024-02-01",
    to: "2024-02-29",
  });
  assert.equal(leap.body.data.statistics.highest, 111);
  const january = await avery
    .get("/api/reports/monthly?date=2026-01-15")
    .expect(200);
  assert.deepEqual(january.body.data.period, {
    from: "2025-12-01",
    to: "2025-12-31",
  });
  assert.equal(january.body.data.statistics.highest, 112);
});

test("moves and deletes a reading, then reflects both changes in reports", async () => {
  const moved = await write(avery, "patch", `/readings/${readingId}`, {
    date: "2026-10-14",
    slot: 1,
  }).expect(200);
  assert.equal(moved.body.data.date, "2026-10-14");
  const beforeDelete = await avery
    .get("/api/reports/daily?date=2026-10-14")
    .expect(200);
  assert.equal(beforeDelete.body.data.statistics.count, 1);
  await write(avery, "delete", `/readings/${readingId}`).expect(204, "");
  await avery.get(`/api/readings/${readingId}`).expect(404);
  const afterDelete = await avery
    .get("/api/reports/daily?date=2026-10-14")
    .expect(200);
  assert.equal(afterDelete.body.data.statistics.count, 0);
});

test("returns ordered monthly trend data with gaps, aggregates and account isolation", async () => {
  await add(avery, "2024-03-03", 3, 101).expect(201);
  await add(avery, "2024-03-03", 1, 100).expect(201);
  await add(avery, "2024-03-05", 4, 180).expect(201);
  await add(jordan, "2024-03-03", 2, 300).expect(201);
  const url = "/api/reports/trends?month=2024-03";
  await api.get(url).expect(401);
  const {
    body: { data },
  } = await avery.get(url).expect(200);
  assert.equal(data.month, "2024-03");
  assert.deepEqual(data.period, { from: "2024-03-01", to: "2024-03-31" });
  assert.deepEqual(data.statistics, { count: 3, lowest: 100, highest: 180 });
  assert.deepEqual(
    data.readings.map(({ date, slot }) => [date, slot]),
    [
      ["2024-03-03", 1],
      ["2024-03-03", 3],
      ["2024-03-05", 4],
    ],
  );
  assert.equal(data.days.length, 31);
  assert.equal(data.days[2].average, 100.5);
  assert.deepEqual(data.days[3], {
    date: "2024-03-04",
    average: null,
    lowest: null,
    highest: null,
    count: 0,
    readings: [],
  });
  const empty = await jordan
    .get("/api/reports/trends?month=2024-02")
    .expect(200);
  assert.equal(empty.body.data.days.length, 29);
  assert.equal(empty.body.data.statistics.count, 0);
  await avery.get("/api/reports/trends?month=2024-13").expect(400);
  await avery.get("/api/reports/trends?month=2026-11").expect(400);
});

test("requires explicit patient consent for read-only doctor reports and applies revocation", async () => {
  const doctorUser = {
    ...account,
    name: "Dr. Casey Taylor",
    email: "casey@example.test",
  };
  await write(api, "post", "/auth/register", {
    ...registration(doctorUser),
    role: "doctor",
  }).expect(400);
  const {
    body: {
      data: { user },
    },
  } = await write(
    api,
    "post",
    "/auth/register",
    registration(doctorUser),
  ).expect(201);
  await db.query("UPDATE users SET role = 'doctor' WHERE id = $1", [user.id]);
  const doctor = request.agent(app);
  const session = await logIn(doctor, doctorUser).expect(200);
  assert.equal(session.body.data.user.role, "doctor");
  const {
    body: {
      data: { user: patient },
    },
  } = await avery.get("/api/auth/me").expect(200);
  const {
    body: {
      data: { user: unassigned },
    },
  } = await jordan.get("/api/auth/me").expect(200);
  const daily = `/api/reports/daily?date=2026-10-15&patientId=${patient.id}`;
  const trend = `/api/reports/trends?month=2024-03&patientId=${patient.id}`;
  await doctor.get("/api/care/assignments").expect(200, { data: [] });
  await doctor.get(daily).expect(404);
  await doctor.get(trend).expect(404);
  await doctor.get("/api/readings").expect(403);
  await add(doctor, "2026-10-15", 1, 100).expect(403);
  await write(doctor, "post", "/care/assignments", {
    doctorEmail: doctorUser.email,
  }).expect(403);
  await write(avery, "post", "/care/assignments", {
    doctorEmail: other.email,
  }).expect(404);
  await write(avery, "post", "/care/assignments", {
    doctorEmail: doctorUser.email,
  }).expect(204);
  await write(avery, "post", "/care/assignments", {
    doctorEmail: doctorUser.email,
  }).expect(204);
  const assigned = await doctor.get("/api/care/assignments").expect(200);
  assert.deepEqual(
    assigned.body.data.map(({ id, name }) => ({ id, name })),
    [{ id: patient.id, name: patient.name }],
  );
  assert.deepEqual(
    (await doctor.get(daily).expect(200)).body,
    (await avery.get("/api/reports/daily?date=2026-10-15").expect(200)).body,
  );
  await doctor
    .get(`/api/reports/mtd?date=2026-10-15&patientId=${patient.id}`)
    .expect(200);
  await doctor
    .get(`/api/reports/monthly?date=2026-10-15&patientId=${patient.id}`)
    .expect(200);
  const sharedTrend = await doctor.get(trend).expect(200);
  assert.equal(sharedTrend.body.data.statistics.count, 3);
  await doctor
    .get(daily.replace(`patientId=${patient.id}`, `patientId=${unassigned.id}`))
    .expect(404);
  await jordan.get(daily).expect(404);
  await write(avery, "delete", `/care/assignments/${user.id}`).expect(204);
  await doctor.get(daily).expect(404);
  await doctor.get(trend).expect(404);
  await doctor.get("/api/care/assignments").expect(200, { data: [] });
});

test(
  "Redis caches reports per owner and invalidates all affected dates across create, move and delete",
  { skip: !redis },
  async () => {
    const averyId = (await avery.get("/api/auth/me").expect(200)).body.data.user
      .id;
    const april = [
      "/api/reports/daily?date=2025-04-10",
      "/api/reports/mtd?date=2025-04-25",
      "/api/reports/monthly?date=2025-05-01",
      "/api/reports/trends?month=2025-04",
    ];
    const may = [
      "/api/reports/daily?date=2025-05-11",
      "/api/reports/mtd?date=2025-05-25",
      "/api/reports/monthly?date=2025-06-01",
      "/api/reports/trends?month=2025-05",
    ];
    const reportCount = async (agent, path) =>
      (await agent.get(path).expect(200)).body.data.statistics.count;
    const verifyCounts = async (paths, expected) => {
      for (const path of paths)
        assert.equal(await reportCount(avery, path), expected);
    };

    await add(jordan, "2025-04-10", 1, 275).expect(201);
    assert.equal(await reportCount(jordan, april[0]), 1);
    await verifyCounts([...april, ...may], 0);
    const {
      rows: [initial],
    } = await db.query("SELECT report_version FROM users WHERE id = $1", [
      averyId,
    ]);
    const key = `sweety:report:v1:user:${averyId}:${initial.report_version}:daily:2025-04-10`;
    assert.equal(JSON.parse(await redis.get(key)).statistics.count, 0);
    assert.ok((await redis.ttl(key)) > 0);

    const reading = await add(avery, "2025-04-10", 1, 151).expect(201);
    const path = `/readings/${reading.body.data.id}`;
    await verifyCounts(april, 1);
    await write(avery, "patch", path, { date: "2025-05-11" }).expect(200);
    await verifyCounts(april, 0);
    await verifyCounts(may, 1);
    await write(avery, "delete", path).expect(204);
    await verifyCounts(may, 0);
    assert.equal(await reportCount(jordan, april[0]), 1);
  },
);

test("logs out and clears the browser session", async () => {
  await write(avery, "post", "/auth/logout").expect(204);
  await avery.get("/api/auth/me").expect(401);
});

test("uses a host-bound Secure cookie in production", async () => {
  const production = request(
    createApp({
      db,
      clock,
      config: {
        ...config,
        origin: "https://sweety.example.test",
        production: true,
      },
    }),
  );
  const login = await logIn(production).expect(200);
  const [cookie] = login.headers["set-cookie"];
  assert.match(cookie, /^__Host-sweety_session=/);
  assert.match(cookie, /; Path=\//);
  assert.match(cookie, /; HttpOnly/);
  assert.match(cookie, /; Secure/);
  assert.doesNotMatch(cookie, /domain=/i);
});

test("rate-limits repeated invalid authentication requests", async () => {
  let blocked = false;
  for (let index = 0; index <= 20; index++) {
    const result = await write(api, "post", "/auth/login", {});
    if (result.status === 429) {
      assert.equal(result.body.error.code, "AUTH_RATE_LIMIT");
      blocked = true;
      break;
    }
    assert.equal(result.status, 401);
  }
  assert.equal(blocked, true);
});
