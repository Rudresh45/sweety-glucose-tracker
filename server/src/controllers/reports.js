import { z } from "zod";
import { getMonthlyTrend, getReport } from "../repositories/reports.js";
import { readingDate, validate } from "../validators/input.js";

export const reportController = (db, today, kind) => async (req, res) => {
  const { date } = validate(
    z.strictObject({ date: readingDate(today()) }),
    req.query,
  );
  res.json({ data: await getReport(db, req.userId, date, kind) });
};

export const trendController = (db, today) => async (req, res) => {
  const { month } = validate(
    z.strictObject({
      month: z
        .string()
        .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Choose a valid month.")
        .transform((value) => `${value}-01`)
        .pipe(readingDate(today()))
        .transform((date) => date.slice(0, 7)),
    }),
    req.query,
  );
  res.json({ data: await getMonthlyTrend(db, req.userId, month) });
};
