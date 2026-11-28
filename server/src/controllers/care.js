import { z } from "zod";
import { ApiError } from "../middleware/errors.js";
import { validate } from "../validators/input.js";

export const accountId = z
  .string()
  .regex(/^[1-9]\d{0,9}$/, "Choose a valid account.")
  .transform(Number)
  .pipe(z.int().max(2147483647, "Choose a valid account."));

const doctorEmailInput = z.strictObject({
  doctorEmail: z
    .string()
    .trim()
    .toLowerCase()
    .max(254)
    .pipe(z.email({ error: "Enter a valid doctor email." })),
});

export const careControllers = (db) => ({
  list: async (req, res) => {
    const doctor = req.role === "doctor";
    const owner = doctor ? "doctor_id" : "patient_id";
    const counterpart = doctor ? "patient_id" : "doctor_id";
    const { rows } = await db.query(
      `SELECT u.id, u.name, a.granted_at AS "grantedAt"
       FROM doctor_assignments a JOIN users u ON u.id = a.${counterpart}
       WHERE a.${owner} = $1 AND u.role = $2 ORDER BY u.name, u.id`,
      [req.userId, doctor ? "patient" : "doctor"],
    );
    res.json({ data: rows });
  },
  grant: async (req, res) => {
    const { doctorEmail } = validate(doctorEmailInput, req.body);
    const { rowCount } = await db.query(
      `INSERT INTO doctor_assignments (patient_id, doctor_id)
       SELECT p.id, d.id FROM users p CROSS JOIN users d
       WHERE p.id = $1 AND p.role = 'patient' AND d.email = $2 AND d.role = 'doctor'
       ON CONFLICT (patient_id, doctor_id) DO UPDATE SET granted_at = doctor_assignments.granted_at`,
      [req.userId, doctorEmail],
    );
    if (!rowCount)
      throw new ApiError(
        404,
        "DOCTOR_NOT_FOUND",
        "No doctor account matches that email.",
      );
    res.status(204).end();
  },
  revoke: async (req, res) => {
    const doctorId = validate(accountId, req.params.doctorId);
    await db.query(
      "DELETE FROM doctor_assignments WHERE patient_id = $1 AND doctor_id = $2",
      [req.userId, doctorId],
    );
    res.status(204).end();
  },
});

export async function reportOwner(db, req, patientId) {
  if (req.role === "patient" && !patientId) return req.userId;
  if (req.role === "doctor" && patientId) {
    const { rowCount } = await db.query(
      `SELECT 1 FROM doctor_assignments a JOIN users p ON p.id = a.patient_id
       WHERE a.doctor_id = $1 AND a.patient_id = $2 AND p.role = 'patient'`,
      [req.userId, patientId],
    );
    if (rowCount) return patientId;
  }
  throw new ApiError(
    404,
    "PATIENT_NOT_FOUND",
    "Patient reports are unavailable.",
  );
}
