import { promotionalSourceEnum } from "../db/schema/attendees.js";

export interface EditAttendeeInput {
  name: string;
  email: string;
  promotionalSource: (typeof promotionalSourceEnum.enumValues)[number] | null;
}

export type EditAttendeeFieldErrors = Record<string, string>;

export type EditAttendeeValidationResult =
  | { ok: true; value: EditAttendeeInput }
  | { ok: false; errors: EditAttendeeFieldErrors };

const REQUIRED = "This is a required field";
const INVALID_EMAIL = "Enter a valid email address";
const NAME_MAX_LENGTH = 100;
const EMAIL_MAX_LENGTH = 255;

export function validateEditAttendee(body: unknown): EditAttendeeValidationResult {
  const input =
    body && typeof body === "object" && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : {};
  const errors: EditAttendeeFieldErrors = {};

  let name = "";
  if (typeof input.name !== "string") {
    errors.name = REQUIRED;
  } else {
    name = input.name.trim();
    if (!name) errors.name = REQUIRED;
    else if (name.length > NAME_MAX_LENGTH) {
      errors.name = `Must be at most ${NAME_MAX_LENGTH} characters`;
    }
  }

  let email = "";
  if (typeof input.email !== "string") {
    errors.email = REQUIRED;
  } else {
    email = input.email.trim().toLowerCase();
    if (!email) errors.email = REQUIRED;
    else if (
      email.length > EMAIL_MAX_LENGTH ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      errors.email = INVALID_EMAIL;
    }
  }

  let promotionalSource: EditAttendeeInput["promotionalSource"] = null;
  if (input.promotionalSource !== undefined && input.promotionalSource !== null) {
    if (typeof input.promotionalSource !== "string") {
      errors.promotionalSource =
        `Must be one of: ${promotionalSourceEnum.enumValues.join(", ")}`;
    } else {
    const trimmed = input.promotionalSource.trim();
    if (trimmed) {
      const source = promotionalSourceEnum.enumValues.find(
        (value) => value === trimmed,
      );
      if (!source) {
        errors.promotionalSource =
          `Must be one of: ${promotionalSourceEnum.enumValues.join(", ")}`;
      } else {
        promotionalSource = source;
      }
    }
    }
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };

  return {
    ok: true,
    value: {
      name,
      email,
      promotionalSource,
    },
  };
}
