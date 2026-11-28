import { ApiError } from "./errors.js";

export const activeAccount = (db) => async (req, _res, next) => {
  const {
    rows: [account],
  } = await db.query("SELECT role FROM users WHERE id = $1", [req.userId]);
  if (!account)
    throw new ApiError(401, "AUTH_REQUIRED", "Please sign in to continue.");
  req.role = account.role;
  next();
};

export function patientOnly(req, _res, next) {
  if (req.role !== "patient") {
    throw new ApiError(
      403,
      "PATIENT_ONLY",
      "This action is available to patient accounts.",
    );
  }
  next();
}
