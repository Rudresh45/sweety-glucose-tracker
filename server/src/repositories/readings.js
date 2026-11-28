const columns =
  "id, reading_date::text AS date, time_slot AS slot, glucose_value AS glucose";

export async function listReadings(db, userId, { date, slot }) {
  const params = [userId];
  const filters = ["user_id = $1"];
  if (date) filters.push(`reading_date = $${params.push(date)}`);
  if (slot) filters.push(`time_slot = $${params.push(slot)}`);

  const { rows } = await db.query(
    `SELECT ${columns} FROM readings WHERE ${filters.join(" AND ")}
     ORDER BY reading_date DESC, time_slot ASC`,
    params,
  );
  return rows;
}

export async function getReading(db, userId, id) {
  const { rows } = await db.query(
    `SELECT ${columns} FROM readings WHERE user_id = $1 AND id = $2`,
    [userId, id],
  );
  return rows[0];
}

export async function takenSlots(db, { userId, date, excludeId }) {
  const { rows } = await db.query(
    `SELECT time_slot FROM readings
     WHERE user_id = $1 AND reading_date = $2 AND id IS DISTINCT FROM $3::integer`,
    [userId, date, excludeId ?? null],
  );
  return rows.map((row) => row.time_slot);
}

export async function insertReading(db, userId, { date, slot, glucose }) {
  const { rows } = await db.query(
    `INSERT INTO readings (user_id, reading_date, time_slot, glucose_value)
     VALUES ($1, $2, $3, $4) RETURNING ${columns}`,
    [userId, date, slot, glucose],
  );
  return rows[0];
}

export async function updateReading(db, userId, id, { date, slot, glucose }) {
  const { rows } = await db.query(
    `UPDATE readings SET reading_date = $3, time_slot = $4, glucose_value = $5,
       updated_at = CURRENT_TIMESTAMP
     WHERE user_id = $1 AND id = $2 RETURNING ${columns}`,
    [userId, id, date, slot, glucose],
  );
  return rows[0];
}

export async function removeReading(db, userId, id) {
  const result = await db.query(
    "DELETE FROM readings WHERE user_id = $1 AND id = $2",
    [userId, id],
  );
  return result.rowCount > 0;
}
