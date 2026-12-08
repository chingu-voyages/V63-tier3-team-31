import {
  ATTENDEE_PROMOTIONAL_SOURCES,
  type CreateAttendeeInput,
} from "../types";

export interface AddAttendeeFormValues {
  name: string;
  email: string;
  promotionalSource: string;
}

export type AddAttendeeField = keyof AddAttendeeFormValues;
export type AddAttendeeFormErrors = Partial<
  Record<AddAttendeeField, string>
>;

export const EMPTY_ADD_ATTENDEE_FORM: AddAttendeeFormValues = {
  name: "",
  email: "",
  promotionalSource: "",
};

const EMAIL_MAX_LENGTH = 255;
const NAME_MAX_LENGTH = 100;

export function validateAddAttendeeField(
  field: AddAttendeeField,
  values: AddAttendeeFormValues,
): string | undefined {
  if (field === "name") {
    if (!values.name.trim()) return "This is a required field";
    if (values.name.trim().length > NAME_MAX_LENGTH) {
      return `Must be at most ${NAME_MAX_LENGTH} characters`;
    }
  }

  if (field === "email") {
    const email = values.email.trim();
    if (!email) return "This is a required field";
    if (
      email.length > EMAIL_MAX_LENGTH ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      return "Enter a valid email address";
    }
  }

  if (
    field === "promotionalSource" &&
    values.promotionalSource &&
    !ATTENDEE_PROMOTIONAL_SOURCES.some(
      (source) => source === values.promotionalSource,
    )
  ) {
    return `Must be one of: ${ATTENDEE_PROMOTIONAL_SOURCES.join(", ")}`;
  }
}

export function validateAddAttendeeForm(
  values: AddAttendeeFormValues,
): AddAttendeeFormErrors {
  const fields: AddAttendeeField[] = [
    "name",
    "email",
    "promotionalSource",
  ];
  const errors: AddAttendeeFormErrors = {};

  for (const field of fields) {
    const error = validateAddAttendeeField(field, values);
    if (error) errors[field] = error;
  }

  return errors;
}

export function toCreateAttendeeInput(
  values: AddAttendeeFormValues,
): CreateAttendeeInput {
  const promotionalSource = ATTENDEE_PROMOTIONAL_SOURCES.find(
    (source) => source === values.promotionalSource,
  );

  return {
    name: values.name.trim(),
    email: values.email.trim().toLowerCase(),
    promotionalSource: promotionalSource ?? null,
  };
}
