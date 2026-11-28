import { transaction } from "../config/database.js";
import { ApiError } from "../middleware/errors.js";
import * as repository from "../repositories/readings.js";
import { readingMessages } from "../utils/readings.js";

function notFound() {
  return new ApiError(404, "READING_NOT_FOUND", "Reading not found.");
}

export async function findReading(db, userId, id) {
  const reading = await repository.getReading(db, userId, id);
  if (!reading) throw notFound();
  return reading;
}

async function requireSlot(db, userId, reading, excludeId) {
  const slots = await repository.takenSlots(db, {
    userId,
    date: reading.date,
    excludeId,
  });
  if (slots.length >= 4)
    throw new ApiError(409, "DAILY_LIMIT", readingMessages.limit);
  if (slots.includes(reading.slot)) {
    throw new ApiError(
      409,
      "SLOT_TAKEN",
      readingMessages.duplicate(reading.slot),
    );
  }
}

function lockedWrite(pool, userId, work) {
  return transaction(pool, async (db) => {
    // All reading writes for an account lock the same row before checking availability.
    const result = await db.query(
      "SELECT id FROM users WHERE id = $1 FOR UPDATE",
      [userId],
    );
    if (result.rowCount === 0) {
      throw new ApiError(401, "AUTH_REQUIRED", "Please sign in to continue.");
    }
    return work(db);
  });
}

async function saveReading(pool, userId, values, id, today) {
  let reading = values;
  try {
    return await lockedWrite(pool, userId, async (db) => {
      if (id) {
        const existing = await findReading(db, userId, id);
        reading = { ...existing, ...values };
        if (reading.date > today) {
          const message = readingMessages.future;
          throw new ApiError(400, "INVALID_INPUT", message, { date: message });
        }
      }
      await requireSlot(db, userId, reading, id);
      return id
        ? repository.updateReading(db, userId, id, reading)
        : repository.insertReading(db, userId, reading);
    });
  } catch (error) {
    if (
      error.code === "23505" &&
      error.constraint === "readings_user_date_slot_key"
    ) {
      await requireSlot(pool, userId, reading, id);
      throw new ApiError(
        409,
        "SLOT_TAKEN",
        readingMessages.duplicate(reading.slot),
      );
    }
    throw error;
  }
}

export const createReading = (pool, userId, values) =>
  saveReading(pool, userId, values);
export const editReading = (pool, userId, id, values, today) =>
  saveReading(pool, userId, values, id, today);

export async function deleteReading(pool, userId, id) {
  return lockedWrite(pool, userId, async (db) => {
    if (!(await repository.removeReading(db, userId, id))) throw notFound();
  });
}
