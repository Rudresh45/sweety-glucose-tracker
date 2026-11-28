import { isCalendarDate, localDate } from "../utils/dates.js";

export const reminderName = "daily-reading-reminder";

export function reminderDate(job, timezone) {
  const scheduledAt = job.opts?.prevMillis ?? job.timestamp + job.delay;
  const date = job.data?.date ?? localDate(timezone, new Date(scheduledAt));
  if (!isCalendarDate(date)) throw new Error("Invalid reminder date.");
  return date;
}

export async function recordReminderRun(db, date) {
  const {
    rows: [outcome],
  } = await db.query(
    `WITH patients AS (
       SELECT u.id, COUNT(r.id) AS readings
       FROM users u LEFT JOIN readings r ON r.user_id = u.id AND r.reading_date = $1
       WHERE u.role = 'patient' GROUP BY u.id
     )
     INSERT INTO reminder_runs (run_date, evaluated_count, reminder_count)
     SELECT $1, COUNT(*)::int, COUNT(*) FILTER (WHERE readings < 4)::int FROM patients
     ON CONFLICT (run_date) DO NOTHING
     RETURNING evaluated_count AS "eligibleAccounts", reminder_count AS "reminderRecords"`,
    [date],
  );
  if (outcome) return { status: "completed", ...outcome };

  const {
    rows: [previous],
  } = await db.query(
    'SELECT evaluated_count AS "eligibleAccounts" FROM reminder_runs WHERE run_date = $1',
    [date],
  );
  return {
    status: "duplicate",
    eligibleAccounts: previous.eligibleAccounts,
    reminderRecords: 0,
  };
}

export function reminderLog(jobId, scheduledDate, outcome) {
  console.log(
    JSON.stringify({
      event: reminderName,
      jobId: jobId ?? null,
      scheduledDate: scheduledDate ?? null,
      executedAt: new Date().toISOString(),
      ...outcome,
    }),
  );
}
