import { z } from "zod";
import { getReport } from "../repositories/reports.js";
import { readingDate, validate } from "../validators/input.js";

export const reportController = (db, today, kind) => async (req, res) => {
  const { date } = validate(
    z.strictObject({ date: readingDate(today()) }),
    req.query,
  );
  res.json({ data: await getReport(db, req.userId, date, kind) });
};
