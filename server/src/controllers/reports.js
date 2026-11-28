import { z } from "zod";
import { getMonthlyTrend, getReport } from "../repositories/reports.js";
import { readingDate, validate } from "../validators/input.js";
import { accountId, reportOwner } from "./care.js";

export const reportController = (db, today, kind) => async (req, res) => {
  const { date, patientId } = validate(
    z.strictObject({
      date: readingDate(today()),
      patientId: accountId.optional(),
    }),
    req.query,
  );
  const owner = await reportOwner(db, req, patientId);
  res.json({ data: await getReport(db, owner, date, kind) });
};

export const trendController = (db, today) => async (req, res) => {
  const { month, patientId } = validate(
    z.strictObject({
      patientId: accountId.optional(),
      month: z
        .string()
        .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Choose a valid month.")
        .transform((value) => `${value}-01`)
        .pipe(readingDate(today()))
        .transform((date) => date.slice(0, 7)),
    }),
    req.query,
  );
  const owner = await reportOwner(db, req, patientId);
  res.json({ data: await getMonthlyTrend(db, owner, month) });
};
