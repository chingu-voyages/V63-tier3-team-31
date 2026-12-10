import type {
  CreateEventPayload,
  CreateEventServerField,
  EventStatus,
  EventType,
} from "../types";
import type { EventResponse } from "@/features/dashboard/types";

export const NAME_MAX_WORDS = 50;
export const DESCRIPTION_MAX_WORDS = 200;

export const REQUIRED_MESSAGE = "This is a required field";
export const INCOMPLETE_URL_MESSAGE =
  "Please enter a complete URL starting with http:// or https://";

/**
 * Image types an event image link may point to. SVG is left out on purpose: an SVG
 * file can contain scripts, so it is not treated as a safe image.
 */
export const IMAGE_EXTENSIONS = ["jpg", "jpeg", "png", "gif", "webp", "avif"] as const;
export const IMAGE_EXTENSION_MESSAGE = `The image link must point to an image file ending in ${IMAGE_EXTENSIONS.map((e) => `.${e}`).join(", ")}`;

export const STATUS_OPTIONS: { value: EventStatus; label: string }[] = [
  { value: "upcoming", label: "Upcoming" },
  { value: "ongoing", label: "Ongoing" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

/** What the form holds: every input's raw string value. */
export interface CreateEventFormValues {
  name: string;
  eventType: EventType | "";
  venue: string;
  date: string; // yyyy-mm-dd from <input type="date">
  endDate: string; // yyyy-mm-dd from <input type="date">
  startTime: string; // HH:mm from <input type="time">
  endTime: string;
  expectedAttendance: string;
  ticketPrice: string;
  status: EventStatus | "";
  description: string;
  registrationLink: string;
  imageUrl: string;
}

export type CreateEventField = keyof CreateEventFormValues;
export type CreateEventFormErrors = Partial<Record<CreateEventField, string>>;

/** Fields in the order they appear on the form, so the first error can get focus. */
export const FIELD_ORDER: CreateEventField[] = [
  "name",
  "eventType",
  "venue",
  "date",
  "endDate",
  "startTime",
  "endTime",
  "expectedAttendance",
  "ticketPrice",
  "status",
  "description",
  "registrationLink",
  "imageUrl",
];

export const EMPTY_FORM: CreateEventFormValues = {
  name: "",
  eventType: "physical",
  venue: "",
  date: "",
  endDate: "",
  startTime: "",
  endTime: "",
  expectedAttendance: "",
  ticketPrice: "",
  status: "upcoming",
  description: "",
  registrationLink: "",
  imageUrl: "",
};

export function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

/**
 * Splits text where the word limit runs out: `within` keeps the first `limit` words
 * (and the whitespace after them), `overflow` is everything from the next word on.
 */
export function splitAtWordLimit(
  text: string,
  limit: number,
): { within: string; overflow: string } {
  const words = text.matchAll(/\S+/g);
  let count = 0;
  for (const word of words) {
    count += 1;
    if (count > limit) {
      return { within: text.slice(0, word.index), overflow: text.slice(word.index) };
    }
  }
  return { within: text, overflow: "" };
}

function isHttpUrl(value: string): boolean {
  if (!/^https?:\/\//i.test(value)) return false;
  try {
    return Boolean(new URL(value).hostname);
  } catch {
    return false;
  }
}

/** Whether the URL's path (ignoring ?query and #hash) ends in an allowed image extension. */
export function hasImageExtension(value: string): boolean {
  try {
    const extension = new URL(value).pathname.toLowerCase().split(".").pop() ?? "";
    return (IMAGE_EXTENSIONS as readonly string[]).includes(extension);
  } catch {
    return false;
  }
}

/** A local date + time from the form as a Date, or null when either is missing/invalid. */
function toDate(date: string, time: string): Date | null {
  if (!date || !time) return null;
  const value = new Date(`${date}T${time}`);
  return Number.isNaN(value.getTime()) ? null : value;
}

function required(value: string): string | undefined {
  return value.trim() ? undefined : REQUIRED_MESSAGE;
}

function wordLimit(value: string, limit: number): string | undefined {
  const words = countWords(value);
  return words > limit
    ? `Please shorten this to ${limit} words or fewer (currently ${words})`
    : undefined;
}

/** The error for one field, or undefined when it is valid. */
export function validateField(
  field: CreateEventField,
  values: CreateEventFormValues,
): string | undefined {
  const value = values[field];

  switch (field) {
    case "name":
      return required(value) ?? wordLimit(value, NAME_MAX_WORDS);

    case "description":
      return required(value) ?? wordLimit(value, DESCRIPTION_MAX_WORDS);

    case "eventType":
      return value === "physical" || value === "virtual"
        ? undefined
        : REQUIRED_MESSAGE;

    case "venue":
      if (values.eventType === "virtual") return undefined;
      return required(value);

    case "date":
    case "endDate":
    case "startTime":
    case "status":
      return required(value);

    case "endTime": {
      const missing = required(value);
      if (missing) return missing;
      const start = toDate(values.date, values.startTime);
      const end = toDate(values.endDate || values.date, values.endTime);
      return start && end && end <= start
        ? "End time must be after the start time"
        : undefined;
    }

    case "expectedAttendance": {
      const missing = required(value);
      if (missing) return missing;
      const number = Number(value);
      return Number.isInteger(number) && number >= 0
        ? undefined
        : "Please enter a whole number of 0 or more";
    }

    case "ticketPrice": {
      const missing = required(value);
      if (missing) return missing;
      return /^\d+(\.\d{1,2})?$/.test(value.trim())
        ? undefined
        : "Please enter a dollar amount of 0 or more (e.g. 15 or 15.50)";
    }

    case "registrationLink":
      return value.trim() && !isHttpUrl(value.trim())
        ? INCOMPLETE_URL_MESSAGE
        : undefined;

    case "imageUrl": {
      const missing = required(value);
      if (missing) return missing;
      if (!isHttpUrl(value.trim())) return INCOMPLETE_URL_MESSAGE;
      return hasImageExtension(value.trim()) ? undefined : IMAGE_EXTENSION_MESSAGE;
    }
  }
}

export function validateForm(
  values: CreateEventFormValues,
  includeEndDate = false,
): CreateEventFormErrors {
  const errors: CreateEventFormErrors = {};
  for (const field of FIELD_ORDER) {
    if (field === "endDate" && !includeEndDate) continue;
    const error = validateField(field, values);
    if (error) errors[field] = error;
  }
  return errors;
}

/** Turns valid form values into the POST /api/events or PUT /api/events/:id body. */
export function toCreateEventPayload(values: CreateEventFormValues): CreateEventPayload {
  const startAt = toDate(values.date, values.startTime);
  const endAt = toDate(values.endDate || values.date, values.endTime);
  if (!startAt || !endAt || !values.status || !values.eventType) {
    throw new Error("toCreateEventPayload needs validated form values");
  }

  const registrationLink = values.registrationLink.trim();

  return {
    name: values.name.trim(),
    eventType: values.eventType,
    venue: values.venue.trim() || null,
    startAt: startAt.toISOString(),
    endAt: endAt.toISOString(),
    expectedAttendance: Number(values.expectedAttendance),
    ticketPrice: values.ticketPrice.trim(),
    status: values.status,
    description: values.description.trim(),
    ...(registrationLink ? { registrationLink } : {}),
    imageUrl: values.imageUrl.trim(),
  };
}

/** Converts an Event response into the local date/time strings used by the form. */
export function toEventFormValues(event: EventResponse): CreateEventFormValues {
  const startAt = new Date(event.startAt);
  const endAt = new Date(event.endAt);
  const localDate = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
      date.getDate(),
    ).padStart(2, "0")}`;
  const localTime = (date: Date) =>
    `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(
      2,
      "0",
    )}`;

  return {
    name: event.name,
    eventType: event.eventType,
    venue: event.venue ?? "",
    date: localDate(startAt),
    endDate: localDate(endAt),
    startTime: localTime(startAt),
    endTime: localTime(endAt),
    expectedAttendance: String(event.expectedAttendance),
    ticketPrice: event.ticketPrice,
    status: event.status,
    description: event.description,
    registrationLink: event.registrationLink ?? "",
    imageUrl: event.imageUrl ?? "",
  };
}

const SERVER_TO_FORM_FIELD: Partial<Record<CreateEventServerField, CreateEventField>> = {
  name: "name",
  eventType: "eventType",
  venue: "venue",
  startAt: "startTime",
  endAt: "endTime",
  expectedAttendance: "expectedAttendance",
  ticketPrice: "ticketPrice",
  status: "status",
  description: "description",
  registrationLink: "registrationLink",
  imageUrl: "imageUrl",
};

/** Maps a 400 response's `fields` onto the form's inputs. */
export function mapServerFieldErrors(
  fields: Partial<Record<CreateEventServerField, string>>,
): CreateEventFormErrors {
  const errors: CreateEventFormErrors = {};
  for (const [serverField, message] of Object.entries(fields)) {
    const field = SERVER_TO_FORM_FIELD[serverField as CreateEventServerField];
    if (field && message) errors[field] = message;
  }
  return errors;
}
