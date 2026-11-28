import jwt from "jsonwebtoken";
import { ApiError } from "./errors.js";

const options = { issuer: "sweety", audience: "sweety-web" };
const cookieOptions = (config) => ({
  httpOnly: true,
  secure: config.production,
  sameSite: "strict",
  path: "/",
});
const cookieName = (config) =>
  config.production ? "__Host-sweety_session" : "sweety_session";

export function startSession(res, config, id) {
  const token = jwt.sign({}, config.sessionSecret, {
    ...options,
    algorithm: "HS256",
    subject: String(id),
    expiresIn: config.sessionSeconds,
  });
  res.cookie(cookieName(config), token, {
    ...cookieOptions(config),
    maxAge: config.sessionSeconds * 1000,
  });
}

export function endSession(res, config) {
  res.clearCookie(cookieName(config), cookieOptions(config));
}

export function authenticated(config) {
  return (req, res, next) => {
    try {
      const claims = jwt.verify(
        req.cookies[cookieName(config)] ?? "",
        config.sessionSecret,
        {
          ...options,
          algorithms: ["HS256"],
        },
      );
      const id = Number(claims.sub);
      if (!Number.isInteger(id) || id <= 0 || id > 2147483647)
        throw new Error("Invalid subject");
      req.userId = id;
    } catch {
      endSession(res, config);
      throw new ApiError(401, "AUTH_REQUIRED", "Please sign in to continue.");
    }
    next();
  };
}

export function csrfProtected(config) {
  return (req, _res, next) => {
    if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
    const origin = req.get("Origin");
    if (
      (origin && origin !== config.origin) ||
      req.get("X-Sweety-Request") !== "1"
    ) {
      throw new ApiError(
        403,
        "REQUEST_ORIGIN",
        "This request could not be verified.",
      );
    }
    next();
  };
}
