import { eventStatusEnum, eventTypeEnum } from "../db/schema/events.js";

export const NAME_MAX_WORDS = 50;
export const DESCRIPTION_MAX_WORDS = 200;
const URL_MAX_LENGTH = 2048;
const TEXT_MAX_LENGTH = 255;
const TICKET_PRICE_MAX = 99_999_999.99; // numeric(10, 2)
const ATTENDANCE_MAX = 2_147_483_647; // Postgres integer

export const REQUIRED = "This is a required field";
export const INCOMPLETE_URL = "Please enter a complete URL starting with http:// or https://";

/**
 * Image types an event image link may point to. SVG is left out on purpose: an SVG
 * file can contain scripts, so it is not treated as a safe image.
 */
export const IMAGE_EXTENSIONS = ["jpg", "jpeg", "png", "gif", "webp", "avif"] as const;
export const IMAGE_EXTENSION_MESSAGE = `The image link must point to an image file ending in ${IMAGE_EXTENSIONS.map((e) => `.${e}`).join(", ")}`;

/** Whether the URL's path (ignoring ?query and #hash) ends in an allowed image extension. */
export function hasImageExtension(value: string): boolean {
  try {
    const extension = new URL(value).pathname.toLowerCase().split(".").pop() ?? "";
    return (IMAGE_EXTENSIONS as readonly string[]).includes(extension);
  } catch {
    return false;
  }
}

type EventStatus = (typeof eventStatusEnum.enumValues)[number];
type EventType = (typeof eventTypeEnum.enumValues)[number];

export interface NewEventInput {
  name: string;
  description: string;
  eventType: EventType;
  venue: string | null;
  startAt: Date;
  endAt: Date;
  expectedAttendance: number;
  ticketPrice: string;
  currency: "USD";
  status: EventStatus;
  registrationLink: string | null;
  imageUrl: string;
}

export type FieldErrors = Partial<Record<keyof NewEventInput, string>>;

export type ValidationResult =
  | { ok: true; value: NewEventInput }
  | { ok: false; errors: FieldErrors };

export function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

function isBlank(value: unknown): boolean {
  return (
    value === undefined ||
    value === null ||
    (typeof value === "string" && value.trim() === "")
  );
}

/** A complete http(s) URL with a host, e.g. "https://example.com/register". */
function isHttpUrl(value: string): boolean {
  if (!/^https?:\/\//i.test(value)) return false;
  try {
    return Boolean(new URL(value).hostname);
  } catch {
    return false;
  }
}

function parseDate(value: unknown): Date | null {
  if (typeof value !== "string") return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function parseIsoDateTime(value: unknown): Date | null {
  if (typeof value !== "string") return null;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(value.trim())) {
    return null;
  }
  const date = new Date(value.trim());
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Checks a required text field: present, a string, and within the word/character limits. */
function parseText(
  value: unknown,
  limits: { maxWords?: number; maxLength?: number },
): { text: string; error?: string } {
  if (isBlank(value)) return { text: "", error: REQUIRED };
  if (typeof value !== "string") return { text: "", error: "Must be text" };
  const text = value.trim();
  if (limits.maxWords && countWords(text) > limits.maxWords) {
    return { text, error: `Must be at most ${limits.maxWords} words` };
  }
  if (limits.maxLength && text.length > limits.maxLength) {
    return { text, error: `Must be at most ${limits.maxLength} characters` };
  }
  return { text };
}

function parseUrl(value: unknown): { url: string; error?: string } {
  if (typeof value !== "string") return { url: "", error: "Must be text" };
  const url = value.trim();
  if (url.length > URL_MAX_LENGTH) {
    return { url, error: `Must be at most ${URL_MAX_LENGTH} characters` };
  }
  if (!isHttpUrl(url)) return { url, error: INCOMPLETE_URL };
  return { url };
}

/**
 * Checks a POST /api/events body. Every field is required except `registrationLink`;
 * a blank required field gets "This is a required field". `venue` is required for
 * physical events (`eventType` defaults to physical). `startAt`/`endAt` are ISO
 * date-times, so the client combines the event date with the start and end times.
 */
export function validateCreateEvent(body: unknown): ValidationResult {
  const input = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const errors: FieldErrors = {};

  const name = parseText(input.name, { maxWords: NAME_MAX_WORDS, maxLength: TEXT_MAX_LENGTH });
  if (name.error) errors.name = name.error;

  const description = parseText(input.description, { maxWords: DESCRIPTION_MAX_WORDS });
  if (description.error) errors.description = description.error;

  let eventType: EventType = "physical";
  if (!isBlank(input.eventType)) {
    if (eventTypeEnum.enumValues.includes(input.eventType as EventType)) {
      eventType = input.eventType as EventType;
    } else {
      errors.eventType = `Must be one of: ${eventTypeEnum.enumValues.join(", ")}`;
    }
  }

  let venue: string | null = null;
  if (eventType === "physical" || !isBlank(input.venue)) {
    const parsed = parseText(input.venue, { maxLength: TEXT_MAX_LENGTH });
    if (parsed.error) errors.venue = parsed.error;
    venue = parsed.text;
  }

  let startAt: Date | null = null;
  if (isBlank(input.startAt)) errors.startAt = REQUIRED;
  else if (!(startAt = parseDate(input.startAt))) errors.startAt = "Must be a valid date and time";

  let endAt: Date | null = null;
  if (isBlank(input.endAt)) errors.endAt = REQUIRED;
  else if (!(endAt = parseDate(input.endAt))) errors.endAt = "Must be a valid date and time";

  if (startAt && endAt && endAt <= startAt) {
    errors.endAt = "End time must be after the start time";
  }

  let expectedAttendance = 0;
  if (isBlank(input.expectedAttendance)) errors.expectedAttendance = REQUIRED;
  else {
    const value = Number(input.expectedAttendance);
    if (!Number.isInteger(value) || value < 0 || value > ATTENDANCE_MAX) {
      errors.expectedAttendance = "Must be a whole number of 0 or more";
    } else expectedAttendance = value;
  }

  let ticketPrice = "";
  if (isBlank(input.ticketPrice)) errors.ticketPrice = REQUIRED;
  else {
    const raw = String(input.ticketPrice).trim();
    if (!/^\d+(\.\d{1,2})?$/.test(raw) || Number(raw) > TICKET_PRICE_MAX) {
      errors.ticketPrice = "Must be a dollar amount of 0 or more, with at most 2 decimals";
    } else ticketPrice = Number(raw).toFixed(2);
  }

  let status: EventStatus = "upcoming";
  if (isBlank(input.status)) errors.status = REQUIRED;
  else if (!eventStatusEnum.enumValues.includes(input.status as EventStatus)) {
    errors.status = `Must be one of: ${eventStatusEnum.enumValues.join(", ")}`;
  } else status = input.status as EventStatus;

  let registrationLink: string | null = null;
  if (!isBlank(input.registrationLink)) {
    const parsed = parseUrl(input.registrationLink);
    if (parsed.error) errors.registrationLink = parsed.error;
    registrationLink = parsed.url;
  }

  let imageUrl = "";
  if (isBlank(input.imageUrl)) errors.imageUrl = REQUIRED;
  else {
    const parsed = parseUrl(input.imageUrl);
    if (parsed.error) errors.imageUrl = parsed.error;
    else if (!hasImageExtension(parsed.url)) errors.imageUrl = IMAGE_EXTENSION_MESSAGE;
    imageUrl = parsed.url;
  }

  if (Object.keys(errors).length > 0 || !startAt || !endAt) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      name: name.text,
      description: description.text,
      eventType,
      venue,
      startAt,
      endAt,
      expectedAttendance,
      ticketPrice,
      currency: "USD",
      status,
      registrationLink,
      imageUrl,
    },
  };
}

/** Checks the full PUT /api/events/:id body. */
export function validateUpdateEvent(body: unknown): ValidationResult {
  const input = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const errors: FieldErrors = {};

  const name = parseText(input.name, { maxWords: NAME_MAX_WORDS, maxLength: TEXT_MAX_LENGTH });
  if (name.error) errors.name = name.error;

  const description = parseText(input.description, { maxWords: DESCRIPTION_MAX_WORDS });
  if (description.error) errors.description = description.error;

  let eventType: EventType;
  if (isBlank(input.eventType)) {
    errors.eventType = REQUIRED;
    eventType = "physical";
  } else if (eventTypeEnum.enumValues.includes(input.eventType as EventType)) {
    eventType = input.eventType as EventType;
  } else {
    errors.eventType = `Must be one of: ${eventTypeEnum.enumValues.join(", ")}`;
    eventType = "physical";
  }

  let venue: string | null = null;
  if (eventType === "physical") {
    const parsed = parseText(input.venue, { maxLength: TEXT_MAX_LENGTH });
    if (parsed.error) errors.venue = parsed.error;
    venue = parsed.text;
  } else if (!isBlank(input.venue)) {
    const parsed = parseText(input.venue, { maxLength: TEXT_MAX_LENGTH });
    if (parsed.error) errors.venue = parsed.error;
    venue = parsed.text;
  }

  let startAt: Date | null = null;
  if (isBlank(input.startAt)) errors.startAt = REQUIRED;
  else if (!(startAt = parseIsoDateTime(input.startAt))) {
    errors.startAt = "Must be a valid date and time";
  }

  let endAt: Date | null = null;
  if (isBlank(input.endAt)) errors.endAt = REQUIRED;
  else if (!(endAt = parseIsoDateTime(input.endAt))) {
    errors.endAt = "Must be a valid date and time";
  }

  if (startAt && endAt && endAt <= startAt) {
    errors.endAt = "End time must be after the start time";
  }

  let expectedAttendance = 0;
  if (isBlank(input.expectedAttendance)) {
    errors.expectedAttendance = REQUIRED;
  } else {
    const value = Number(input.expectedAttendance);
    if (
      typeof input.expectedAttendance !== "string" &&
      typeof input.expectedAttendance !== "number"
    ) {
      errors.expectedAttendance = "Must be a whole number of 0 or more";
    } else if (!Number.isInteger(value) || value < 0 || value > ATTENDANCE_MAX) {
      errors.expectedAttendance = "Must be a whole number of 0 or more";
    } else {
      expectedAttendance = value;
    }
  }

  let ticketPrice = "";
  if (isBlank(input.ticketPrice)) {
    errors.ticketPrice = REQUIRED;
  } else {
    const raw = String(input.ticketPrice).trim();
    if (!/^\d+(?:\.\d{1,2})?$/.test(raw) || Number(raw) > TICKET_PRICE_MAX) {
      errors.ticketPrice = "Must be a dollar amount of 0 or more, with at most 2 decimals";
    } else {
      ticketPrice = Number(raw).toFixed(2);
    }
  }

  let status: EventStatus;
  if (isBlank(input.status)) {
    errors.status = REQUIRED;
    status = "upcoming";
  } else if (eventStatusEnum.enumValues.includes(input.status as EventStatus)) {
    status = input.status as EventStatus;
  } else {
    errors.status = `Must be one of: ${eventStatusEnum.enumValues.join(", ")}`;
    status = "upcoming";
  }

  let registrationLink: string | null = null;
  if (!isBlank(input.registrationLink)) {
    const parsed = parseUrl(input.registrationLink);
    if (parsed.error) errors.registrationLink = parsed.error;
    registrationLink = parsed.url;
  }

  let imageUrl = "";
  if (isBlank(input.imageUrl)) {
    errors.imageUrl = REQUIRED;
  } else {
    const parsed = parseUrl(input.imageUrl);
    if (parsed.error) errors.imageUrl = parsed.error;
    else if (!hasImageExtension(parsed.url)) errors.imageUrl = IMAGE_EXTENSION_MESSAGE;
    imageUrl = parsed.url;
  }

  if (Object.keys(errors).length > 0 || !startAt || !endAt) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      name: name.text,
      description: description.text,
      eventType,
      venue,
      startAt,
      endAt,
      expectedAttendance,
      ticketPrice,
      currency: "USD",
      status,
      registrationLink,
      imageUrl,
    },
  };
}
