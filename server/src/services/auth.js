import bcrypt from "bcrypt";
import { ApiError } from "../middleware/errors.js";
import { insertUser, userForLogin } from "../repositories/users.js";

export const passwordRounds = 12;
const placeholderHash = bcrypt.hash(
  "sweety-local-timing-placeholder",
  passwordRounds,
);

export function invalidCredentials() {
  return new ApiError(
    401,
    "INVALID_CREDENTIALS",
    "Email or password is incorrect.",
  );
}

export async function registerUser(db, { name, email, password }) {
  const passwordHash = await bcrypt.hash(password, passwordRounds);
  try {
    return await insertUser(db, { name, email, passwordHash });
  } catch (error) {
    if (error.code === "23505") {
      const message = "An account already exists for this email.";
      throw new ApiError(409, "EMAIL_EXISTS", message, { email: message });
    }
    throw error;
  }
}

export async function logIn(db, { email, password }) {
  const user = await userForLogin(db, email);
  const matches = await bcrypt.compare(
    password,
    user?.password_hash ?? (await placeholderHash),
  );
  if (!user || !matches) throw invalidCredentials();
  const { id, name } = user;
  return { id, name, email: user.email, role: user.role };
}
