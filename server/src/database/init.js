import { readFile } from "node:fs/promises";
import { createPool } from "../config/database.js";
import { readConfig } from "../config/env.js";

const pool = createPool(readConfig().databaseUrl);
try {
  await pool.query(
    await readFile(new URL("./schema.sql", import.meta.url), "utf8"),
  );
  console.log("Sweety database initialized.");
} catch (error) {
  console.error("Could not initialize the database.", error.code ?? "");
  process.exitCode = 1;
} finally {
  await pool.end();
}
