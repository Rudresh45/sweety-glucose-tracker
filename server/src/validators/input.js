import { z } from "zod";
import { ApiError } from "../middleware/errors.js";
import { isCalendarDate } from "../utils/dates.js";
import { readingMessages } from "../utils/readings.js";

export function validate(schema, input) {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  const fields = Object.create(null);
  for (const issue of result.error.issues) {
    const key = issue.path[0];
    if (key !== undefined && fields[key] === undefined)
      fields[key] = issue.message;
  }
  throw new ApiError(
    400,
    "INVALID_INPUT",
    result.error.issues[0].message,
    fields,
  );
}

const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email({ error: "Enter a valid email address." }));
const password = z
  .string()
  .min(8, "Use at least 8 characters.")
  .refine(
    (value) => Buffer.byteLength(value, "utf8") <= 72,
    "Use at most 72 bytes for your password.",
  )
  .regex(/[a-z]/, "Include a lowercase letter.")
  .regex(/[A-Z]/, "Include an uppercase letter.")
  .regex(/[0-9]/, "Include a number.");

export const registrationInput = z
  .strictObject({
    name: z
      .string()
      .trim()
      .min(2, "Enter your full name.")
      .max(100, "Use at most 100 characters."),
    email,
    password,
    confirmPassword: z.string(),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

export const loginInput = z.strictObject({
  email,
  password: z
    .string()
    .min(1)
    .refine((value) => Buffer.byteLength(value, "utf8") <= 72),
});

export function readingDate(today) {
  return z
    .string({ error: "Choose a valid date." })
    .refine(isCalendarDate, "Choose a valid date.")
    .refine((date) => date <= today, readingMessages.future);
}

const slot = z
  .int({ error: "Choose a valid time slot." })
  .min(1, "Choose a valid time slot.")
  .max(4, "Choose a valid time slot.");

const glucose = z.preprocess(
  (value) =>
    value === null || (typeof value === "string" && value.trim() === "")
      ? undefined
      : value,
  z
    .number({
      error: (issue) =>
        issue.input === undefined
          ? readingMessages.required
          : readingMessages.range,
    })
    .int(readingMessages.range)
    .min(40, readingMessages.range)
    .max(600, readingMessages.range),
);

export function readingInput(today, partial = false) {
  const schema = z.strictObject({ date: readingDate(today), slot, glucose });
  return partial
    ? schema
        .partial()
        .refine(
          (values) => Object.keys(values).length > 0,
          "Provide at least one reading field.",
        )
    : schema;
}

export function readingFilters(today) {
  return z.strictObject({
    date: readingDate(today).optional(),
    slot: z
      .enum(["1", "2", "3", "4"], { error: "Choose a valid time slot." })
      .transform(Number)
      .optional(),
  });
}

export const readingId = z
  .string()
  .regex(/^[1-9]\d{0,9}$/, "Invalid reading ID.")
  .transform(Number)
  .pipe(z.int().max(2147483647, "Invalid reading ID."));
