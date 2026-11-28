export async function getReport(db, userId, selectedDate, kind) {
  const { rows } = await db.query(
    `WITH month AS (
       SELECT date_trunc('month', $2::date::timestamp)::date AS start
     ), period AS (
       SELECT CASE $3 WHEN 'monthly' THEN (start - INTERVAL '1 month')::date
                      WHEN 'mtd' THEN start ELSE $2::date END AS from_date,
              CASE $3 WHEN 'monthly' THEN start - 1 ELSE $2::date END AS to_date
       FROM month
     )
     SELECT p.from_date::text AS "from", p.to_date::text AS "to",
            MAX(r.glucose_value) AS highest, MIN(r.glucose_value) AS lowest,
            ROUND(AVG(r.glucose_value), 1)::float8 AS average, COUNT(r.id)::int AS count,
            CASE WHEN $3 = 'daily' THEN COALESCE(
              json_agg(json_build_object('id', r.id, 'date', r.reading_date::text,
                       'slot', r.time_slot, 'glucose', r.glucose_value) ORDER BY r.time_slot)
              FILTER (WHERE r.id IS NOT NULL), '[]'::json)
            END AS readings
     FROM period p
     LEFT JOIN readings r ON r.user_id = $1 AND r.reading_date BETWEEN p.from_date AND p.to_date
     GROUP BY p.from_date, p.to_date`,
    [userId, selectedDate, kind],
  );
  const { from, to, highest, lowest, average, count, readings } = rows[0];
  const result = {
    type: kind,
    selectedDate,
    period: { from, to },
    statistics: { highest, lowest, average, count },
  };
  if (kind === "daily") result.readings = readings;
  return result;
}
