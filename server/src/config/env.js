import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { z } from "zod";

dotenv.config({
  path: fileURLToPath(new URL("../../.env", import.meta.url)),
  quiet: true,
});

export function readConfig(env = process.env) {
  const settings = z
    .object({
      DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
      JWT_SECRET: z
        .string()
        .refine((secret) => Buffer.byteLength(secret, "utf8") >= 32),
      SESSION_HOURS: z.coerce.number().int().min(1).max(168).default(12),
      APP_TIMEZONE: z
        .string()
        .default("Asia/Kolkata")
        .refine((zone) => {
          try {
            new Intl.DateTimeFormat("en", { timeZone: zone });
            return true;
          } catch {
            return false;
          }
        }),
      APP_ORIGIN: z
        .url({ protocol: /^https?$/ })
        .default("http://127.0.0.1:5173"),
      HOST: z.string().default("127.0.0.1"),
      PORT: z.coerce.number().int().min(1).max(65535).default(4000),
      NODE_ENV: z
        .enum(["development", "production", "test"])
        .default("development"),
      TRUST_PROXY: z.enum(["", "loopback"]).default(""),
      REDIS_URL: z.preprocess(
        (value) => (value === "" ? undefined : value),
        z.url({ protocol: /^rediss?$/ }).optional(),
      ),
      REPORT_CACHE_TTL: z.coerce.number().int().min(1).max(86400).default(300),
      REDIS_TIMEOUT_MS: z.coerce.number().int().min(50).max(5000).default(500),
    })
    .safeParse(env);

  if (!settings.success) {
    throw new Error(
      `Check environment settings: ${settings.error.issues.map((issue) => issue.path[0]).join(", ")}`,
    );
  }

  const values = settings.data;
  const origin = new URL(values.APP_ORIGIN);
  const production = values.NODE_ENV === "production";
  if (
    origin.origin !== values.APP_ORIGIN ||
    (production && origin.protocol !== "https:")
  ) {
    throw new Error(
      "APP_ORIGIN must be an origin without a trailing slash and must use HTTPS in production.",
    );
  }

  return {
    databaseUrl: values.DATABASE_URL,
    sessionSecret: values.JWT_SECRET,
    sessionSeconds: values.SESSION_HOURS * 3600,
    timezone: values.APP_TIMEZONE,
    origin: origin.origin,
    host: values.HOST,
    port: values.PORT,
    production,
    trustProxy: values.TRUST_PROXY || false,
    redisUrl: values.REDIS_URL,
    reportCacheTtl: values.REPORT_CACHE_TTL,
    redisTimeout: values.REDIS_TIMEOUT_MS,
  };
}
