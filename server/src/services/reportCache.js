import Redis from "ioredis";

const cacheKey = (owner, version, type, selection) =>
  `sweety:report:v1:user:${owner}:${version}:${type}:${selection}`;

export function createReportCache(redis, ttl, warn = () => {}) {
  async function safely(operation) {
    try {
      return await operation();
    } catch {
      warn();
      return undefined;
    }
  }
  return {
    get: (key) =>
      safely(async () => {
        const value = await redis.get(key);
        return value === null ? undefined : JSON.parse(value);
      }),
    set: (key, value) =>
      safely(() => redis.set(key, JSON.stringify(value), "EX", ttl)),
    close: () => redis.disconnect(),
  };
}

export function openReportCache(config) {
  if (!config.redisUrl) return undefined;
  const redis = new Redis(config.redisUrl, {
    lazyConnect: true,
    connectTimeout: config.redisTimeout,
    commandTimeout: config.redisTimeout,
    maxRetriesPerRequest: 0,
    enableOfflineQueue: false,
    retryStrategy: (attempt) => Math.min(200 * attempt, 5000),
  });
  let lastWarning = 0;
  const warn = () => {
    const now = Date.now();
    if (now - lastWarning < 60_000) return;
    lastWarning = now;
    console.warn("Report cache unavailable. Using PostgreSQL.");
  };
  redis.on("error", warn);
  void redis.connect().catch(warn);
  return createReportCache(redis, config.reportCacheTtl, warn);
}

export async function readReport(db, cache, owner, type, selection, load) {
  if (!cache) return load();
  const {
    rows: [user],
  } = await db.query("SELECT report_version FROM users WHERE id = $1", [owner]);
  if (!user) return load();

  // Capture the version before loading so an overlapping write always selects a new key.
  const key = cacheKey(owner, user.report_version, type, selection);
  const existing = await cache.get(key);
  if (existing !== undefined) return existing;
  const value = await load();
  await cache.set(key, value);
  return value;
}
