import { listReadings } from "../repositories/readings.js";
import {
  createReading,
  deleteReading,
  editReading,
  findReading,
} from "../services/readings.js";
import {
  readingFilters,
  readingId,
  readingInput,
  validate,
} from "../validators/input.js";

export function readingControllers(db, today) {
  const idOf = (req) => validate(readingId, req.params.id);
  return {
    list: async (req, res) => {
      const filter = validate(readingFilters(today()), req.query);
      res.json({ data: await listReadings(db, req.userId, filter) });
    },
    get: async (req, res) => {
      res.json({ data: await findReading(db, req.userId, idOf(req)) });
    },
    create: async (req, res) => {
      const values = validate(readingInput(today()), req.body);
      const reading = await createReading(db, req.userId, values);
      res
        .location(`/api/readings/${reading.id}`)
        .status(201)
        .json({ data: reading });
    },
    edit: async (req, res) => {
      const id = idOf(req);
      const currentDate = today();
      const values = validate(readingInput(currentDate, true), req.body);
      res.json({
        data: await editReading(db, req.userId, id, values, currentDate),
      });
    },
    remove: async (req, res) => {
      await deleteReading(db, req.userId, idOf(req));
      res.status(204).end();
    },
  };
}
