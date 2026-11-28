import pg from "pg";

export function createPool(connectionString, options) {
  const pool = new pg.Pool({
    connectionString,
    connectionTimeoutMillis: 5000,
    max: 10,
    ...options,
  });
  pool.on("error", (error) => {
    console.error(
      "Unexpected idle database connection error",
      error.code ?? "",
    );
  });
  return pool;
}

export async function transaction(pool, work) {
  const connection = await pool.connect();
  let releaseError;
  try {
    await connection.query("BEGIN");
    const result = await work(connection);
    await connection.query("COMMIT");
    return result;
  } catch (error) {
    try {
      await connection.query("ROLLBACK");
    } catch (rollbackError) {
      releaseError = rollbackError;
    }
    throw error;
  } finally {
    connection.release(releaseError);
  }
}
