import { ApiError } from "../middleware/errors.js";
import { endSession, startSession } from "../middleware/session.js";
import { publicUser } from "../repositories/users.js";
import { invalidCredentials, logIn, registerUser } from "../services/auth.js";
import {
  loginInput,
  registrationInput,
  validate,
} from "../validators/input.js";

export function authControllers(db, config) {
  const session = (user) => ({ user, timezone: config.timezone });
  return {
    register: async (req, res) => {
      const user = await registerUser(
        db,
        validate(registrationInput, req.body),
      );
      res.status(201).json({ data: { user } });
    },
    login: async (req, res) => {
      const input = loginInput.safeParse(req.body);
      if (!input.success) throw invalidCredentials();
      const user = await logIn(db, input.data);
      startSession(res, config, user.id);
      res.json({ data: session(user) });
    },
    logout: (_req, res) => {
      endSession(res, config);
      res.status(204).end();
    },
    me: async (req, res) => {
      const user = await publicUser(db, req.userId);
      if (!user) {
        endSession(res, config);
        throw new ApiError(401, "AUTH_REQUIRED", "Please sign in to continue.");
      }
      res.json({ data: session(user) });
    },
  };
}
