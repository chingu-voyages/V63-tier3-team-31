import { promotionalSourceEnum } from "../db/schema/attendees.js";

const NAME_MAX_LENGTH = 100;
const EMAIL_MAX_LENGTH = 255;
const REQUIRED = "This is a required field";
const INVALID_EMAIL = "Enter a valid email address";
const DUPLICATE_ATTENDEE = "This attendee has been registered for the event";

export interface NewAttendeeInput {
  name: string;
  email: string;
  promotionalSource: (typeof promotionalSourceEnum.enumValues)[number] | null;
}

export type AttendeeFieldErrors = Partial<
  Record<keyof NewAttendeeInput, string>
>;

export type AttendeeValidationResult =
  | { ok: true; value: NewAttendeeInput }
  | { ok: false; errors: AttendeeFieldErrors };

export function validateCreateAttendee(body: unknown): AttendeeValidationResult {
  const input =
    body && typeof body === "object" && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : {};
  const errors: AttendeeFieldErrors = {};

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

  let promotionalSource: NewAttendeeInput["promotionalSource"] = null;
  if (input.promotionalSource !== undefined && input.promotionalSource !== null) {
    if (
      typeof input.promotionalSource === "string" &&
      input.promotionalSource.trim() === ""
    ) {
      promotionalSource = null;
    } else {
      const source =
        typeof input.promotionalSource === "string"
          ? promotionalSourceEnum.enumValues.find(
              (value) => value === input.promotionalSource,
            )
          : undefined;
      if (source) promotionalSource = source;
      else {
        errors.promotionalSource =
          `Must be one of: ${promotionalSourceEnum.enumValues.join(", ")}`;
      }
    }
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };

  return {
    ok: true,
    value: { name, email, promotionalSource },
  };
}

export { DUPLICATE_ATTENDEE };
