import { z } from "zod";
import { getMonthlyTrend, getReport } from "../repositories/reports.js";
import { readReport } from "../services/reportCache.js";
import { readingDate, validate } from "../validators/input.js";
import { accountId, reportOwner } from "./care.js";

export const reportController =
  (db, today, kind, reportCache) => async (req, res) => {
    const { date, patientId } = validate(
      z.strictObject({
        date: readingDate(today()),
        patientId: accountId.optional(),
      }),
      req.query,
    );
    const owner = await reportOwner(db, req, patientId);
    const data = await readReport(db, reportCache, owner, kind, date, () =>
      getReport(db, owner, date, kind),
    );
    res.json({ data });
  };

export const trendController = (db, today, reportCache) => async (req, res) => {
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
  const data = await readReport(db, reportCache, owner, "trends", month, () =>
    getMonthlyTrend(db, owner, month),
  );
  res.json({ data });
};
