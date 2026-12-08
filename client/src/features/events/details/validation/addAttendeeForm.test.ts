import { describe, expect, it } from "vitest";

import {
  EMPTY_ADD_ATTENDEE_FORM,
  toCreateAttendeeInput,
  validateAddAttendeeForm,
} from "./addAttendeeForm";

describe("add attendee form validation", () => {
  it("requires a name and a valid email address", () => {
    expect(validateAddAttendeeForm(EMPTY_ADD_ATTENDEE_FORM)).toEqual({
      name: "This is a required field",
      email: "This is a required field",
    });

    expect(
      validateAddAttendeeForm({
        ...EMPTY_ADD_ATTENDEE_FORM,
        name: "Alex",
        email: "not-an-email",
      }),
    ).toEqual({ email: "Enter a valid email address" });
  });

  it("trims attendee details and leaves the promotional source optional", () => {
    expect(
      toCreateAttendeeInput({
        name: " Alex Guest ",
        email: " ALEX@example.com ",
        promotionalSource: "",
      }),
    ).toEqual({
      name: "Alex Guest",
      email: "alex@example.com",
      promotionalSource: null,
    });
  });
});
