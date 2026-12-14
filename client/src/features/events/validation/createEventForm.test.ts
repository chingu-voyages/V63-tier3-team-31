import { describe, expect, it } from "vitest";
import {
  EMPTY_FORM,
  IMAGE_EXTENSION_MESSAGE,
  INCOMPLETE_URL_MESSAGE,
  REQUIRED_MESSAGE,
  countWords,
  mapServerFieldErrors,
  splitAtWordLimit,
  toCreateEventPayload,
  validateField,
  validateForm,
  type CreateEventFormValues,
} from "./createEventForm";

const validValues: CreateEventFormValues = {
  name: "Launch party",
  eventType: "physical",
  venue: "Town Hall",
  date: "2026-12-10",
  endDate: "2026-12-10",
  startTime: "18:00",
  endTime: "21:00",
  expectedAttendance: "120",
  ticketPrice: "15.50",
  description: "Celebrating our launch.",
  registrationLink: "",
  imageUrl: "https://example.com/launch.png",
};

const words = (n: number) => Array.from({ length: n }, (_, i) => `w${i + 1}`).join(" ");

describe("countWords", () => {
  it("counts words separated by any whitespace", () => {
    expect(countWords("")).toBe(0);
    expect(countWords("   ")).toBe(0);
    expect(countWords(" one  two\nthree\tfour ")).toBe(4);
  });
});

describe("splitAtWordLimit", () => {
  it("keeps everything when within the limit", () => {
    expect(splitAtWordLimit("a b c", 3)).toEqual({ within: "a b c", overflow: "" });
  });

  it("splits at the first word past the limit, keeping the whitespace", () => {
    expect(splitAtWordLimit("a  b\nc d", 2)).toEqual({ within: "a  b\n", overflow: "c d" });
  });
});

describe("validateForm", () => {
  it("accepts valid values, with no registration link", () => {
    expect(validateForm(validValues)).toEqual({});
  });

  it("flags every blank required field, but not the registration link or image", () => {
    const errors = validateForm({ ...EMPTY_FORM, eventType: "" });

    expect(errors).toEqual({
      name: REQUIRED_MESSAGE,
      venue: REQUIRED_MESSAGE,
      date: REQUIRED_MESSAGE,
      startTime: REQUIRED_MESSAGE,
      endTime: REQUIRED_MESSAGE,
      expectedAttendance: REQUIRED_MESSAGE,
      ticketPrice: REQUIRED_MESSAGE,
      eventType: REQUIRED_MESSAGE,
      description: REQUIRED_MESSAGE,
    });
  });

  it("treats whitespace-only text as blank", () => {
    expect(validateField("venue", { ...validValues, venue: "   " })).toBe(REQUIRED_MESSAGE);
  });

  it("allows a virtual event without a venue", () => {
    expect(
      validateField("venue", { ...validValues, eventType: "virtual", venue: "" }),
    ).toBeUndefined();
  });

  it("requires an end date when validating edit form values", () => {
    expect(
      validateForm({ ...validValues, endDate: "" }, true).endDate,
    ).toBe(REQUIRED_MESSAGE);
  });
});

describe("validateField", () => {
  it("allows exactly 50 name words and rejects 51", () => {
    expect(validateField("name", { ...validValues, name: words(50) })).toBeUndefined();
    expect(validateField("name", { ...validValues, name: words(51) })).toBe(
      "Please shorten this to 50 words or fewer (currently 51)",
    );
  });

  it("allows exactly 200 description words and rejects 201", () => {
    expect(
      validateField("description", { ...validValues, description: words(200) }),
    ).toBeUndefined();
    expect(validateField("description", { ...validValues, description: words(201) })).toMatch(
      /200 words or fewer/,
    );
  });

  it.each(["example.com", "www.example.com", "ftp://example.com", "https://"])(
    "asks for a complete URL for the registration link %s",
    (link) => {
      expect(validateField("registrationLink", { ...validValues, registrationLink: link })).toBe(
        INCOMPLETE_URL_MESSAGE,
      );
    },
  );

  it("accepts http:// and https:// registration links", () => {
    for (const link of ["http://example.com", "https://example.com/register?x=1"]) {
      expect(
        validateField("registrationLink", { ...validValues, registrationLink: link }),
      ).toBeUndefined();
    }
  });

  it("asks for a complete image URL", () => {
    expect(validateField("imageUrl", { ...validValues, imageUrl: "image.png" })).toBe(
      INCOMPLETE_URL_MESSAGE,
    );
  });

  it.each([
    "https://example.com/events/oracle-cloudworld-2023/",
    "https://example.com/photo",
    "https://example.com/logo.svg",
    "https://example.com/script.js",
    "https://example.com/page.html?file=photo.jpg",
  ])("rejects the image link %s: not an allowed image file", (imageUrl) => {
    expect(validateField("imageUrl", { ...validValues, imageUrl })).toBe(IMAGE_EXTENSION_MESSAGE);
  });

  it.each([
    "https://example.com/a.jpg",
    "https://example.com/a.JPEG",
    "http://example.com/a.png",
    "https://example.com/a.gif",
    "https://example.com/a.webp",
    "https://example.com/a.avif",
    "https://cdn.example.com/a.png?w=800#top",
  ])("accepts the image link %s", (imageUrl) => {
    expect(validateField("imageUrl", { ...validValues, imageUrl })).toBeUndefined();
  });

  it("requires the end time to be after the start time", () => {
    expect(validateField("endTime", { ...validValues, endTime: "18:00" })).toBe(
      "End time must be after the start time",
    );
    expect(validateField("endTime", { ...validValues, endTime: "17:00" })).toBe(
      "End time must be after the start time",
    );
  });

  it.each(["-1", "2.5", "abc"])("rejects %s attendees", (value) => {
    expect(
      validateField("expectedAttendance", { ...validValues, expectedAttendance: value }),
    ).toBe("Please enter a whole number of 0 or more");
  });

  it.each(["0", "15", "15.5", "15.50"])("accepts a $%s ticket price", (value) => {
    expect(validateField("ticketPrice", { ...validValues, ticketPrice: value })).toBeUndefined();
  });

  it.each(["-5", "1.999", "abc"])("rejects a %s ticket price", (value) => {
    expect(validateField("ticketPrice", { ...validValues, ticketPrice: value })).toMatch(
      /dollar amount/,
    );
  });
});

describe("toCreateEventPayload", () => {
  it("combines the date with the start and end times as UTC", () => {
    const payload = toCreateEventPayload({
      ...validValues,
      name: "  Launch party  ",
      registrationLink: " https://example.com/r ",
    });

    expect(payload).toEqual({
      name: "Launch party",
      eventType: "physical",
      venue: "Town Hall",
      startAt: "2026-12-10T18:00:00.000Z",
      endAt: "2026-12-10T21:00:00.000Z",
      expectedAttendance: 120,
      ticketPrice: "15.50",
      description: "Celebrating our launch.",
      registrationLink: "https://example.com/r",
      imageUrl: "https://example.com/launch.png",
    });
  });

  it("leaves out an empty registration link", () => {
    expect(toCreateEventPayload(validValues)).not.toHaveProperty("registrationLink");
  });

  it("sends a null image when none is given", () => {
    expect(toCreateEventPayload({ ...validValues, imageUrl: "  " })).toMatchObject({
      imageUrl: null,
    });
  });

  it("uses a null venue for virtual events without one", () => {
    expect(
      toCreateEventPayload({
        ...validValues,
        eventType: "virtual",
        venue: "",
      }),
    ).toMatchObject({ eventType: "virtual", venue: null });
  });
});

describe("mapServerFieldErrors", () => {
  it("puts date-time errors on the time inputs and drops unknown fields", () => {
    expect(
      mapServerFieldErrors({
        startAt: "Must be a valid date and time",
        endAt: "End time must be after the start time",
        name: "Must be at most 50 words",
        eventType: "Must be one of: physical, virtual",
      }),
    ).toEqual({
      startTime: "Must be a valid date and time",
      endTime: "End time must be after the start time",
      name: "Must be at most 50 words",
      eventType: "Must be one of: physical, virtual",
    });
  });
});
