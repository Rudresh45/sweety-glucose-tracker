import bcrypt from "bcrypt";
import { createPool, transaction } from "../config/database.js";
import { readConfig } from "../config/env.js";
import { passwordRounds } from "../services/auth.js";
import { localDate } from "../utils/dates.js";

const config = readConfig();
if (config.production)
  throw new Error("The demo seed is for local development.");
const db = createPool(config.databaseUrl);
const demoEmail = "demo@example.test";
const demoPassword = "SweetyDemo2026!";
const today = localDate(config.timezone);
const [year, month, day] = today.split("-").map(Number);
const dateAt = (monthOffset, dayOfMonth) =>
  new Date(Date.UTC(year, month - 1 + monthOffset, dayOfMonth))
    .toISOString()
    .slice(0, 10);

try {
  const hash = await bcrypt.hash(demoPassword, passwordRounds);
  await transaction(db, async (client) => {
    await client.query(
      `INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, 'doctor')
       ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name, password_hash = EXCLUDED.password_hash, role = EXCLUDED.role`,
      ["Dr. Casey Taylor", "doctor@example.test", hash],
    );
    await client.query(
      `INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3)
       ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name, password_hash = EXCLUDED.password_hash`,
      ["Avery Morgan", demoEmail, hash],
    );
    const {
      rows: [user],
    } = await client.query("SELECT id FROM users WHERE email = $1 FOR UPDATE", [
      demoEmail,
    ]);
    const fixtures = [
      [today, 1, 96],
      [today, 2, 132],
      [today, 3, 118],
      [dateAt(0, day - 1), 1, 102],
      [dateAt(0, day - 1), 3, 126],
      [dateAt(0, day - 3), 2, 137],
      [dateAt(0, day - 3), 4, 121],
      [dateAt(-1, 9), 1, 107],
      [dateAt(-1, 9), 2, 129],
      [dateAt(-1, 20), 1, 99],
      [dateAt(-1, 20), 4, 115],
      [dateAt(-2, 16), 1, 103],
      [dateAt(-2, 16), 3, 143],
    ];
    for (const [date, slot, glucose] of fixtures) {
      await client.query(
        `INSERT INTO readings (user_id, reading_date, time_slot, glucose_value)
         VALUES ($1, $2, $3, $4) ON CONFLICT (user_id, reading_date, time_slot) DO NOTHING`,
        [user.id, date, slot, glucose],
      );
    }
  });
  console.log("Fictional demo account seeded.");
} catch (error) {
  console.error("Could not seed the demo account.", error.code ?? "");
  process.exitCode = 1;
} finally {
  await db.end();
}
