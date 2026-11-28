export class ApiError extends Error {
  constructor(status, code, message, fields) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

export function sendError(res, status, code, message, fields) {
  const error = { code, message };
  if (fields) error.fields = fields;
  return res.status(status).json({ error });
}

export function errorHandler(error, _req, res, _next) {
  if (error instanceof ApiError) {
    return sendError(
      res,
      error.status,
      error.code,
      error.message,
      error.fields,
    );
  }
  if (error.type === "entity.parse.failed") {
    return sendError(
      res,
      400,
      "INVALID_JSON",
      "Please send a valid JSON request.",
    );
  }
  if (error.status === 413) {
    return sendError(res, 413, "BODY_TOO_LARGE", "This request is too large.");
  }
  if (
    error.code === "23514" ||
    error.code === "22008" ||
    error.code === "22P02"
  ) {
    return sendError(
      res,
      400,
      "INVALID_INPUT",
      "The supplied values are invalid.",
    );
  }
  console.error("Unhandled request error", error.code ?? error.name);
  return sendError(
    res,
    500,
    "INTERNAL_ERROR",
    "Something went wrong. Please try again.",
  );
}
