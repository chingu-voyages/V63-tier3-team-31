import {
  EMAIL_MAX_LENGTH,
  EMAIL_PATTERN,
  NAME_MAX_LENGTH,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  normalizeEmail,
} from "./auth.validator.js";

export type FieldErrors = Record<string, string>;
type Result<T> = { ok: true; value: T } | { ok: false; errors: FieldErrors };

function readBody(body: unknown): Record<string, unknown> {
  return body && typeof body === "object" ? (body as Record<string, unknown>) : {};
}

function result<T>(value: T, errors: FieldErrors): Result<T> {
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, value };
}

/** PATCH /account/profile body: `{ name }`. */
export function validateProfile(body: unknown): Result<{ name: string }> {
  const input = readBody(body);
  const errors: FieldErrors = {};

  const name = typeof input.name === "string" ? input.name.trim() : "";
  if (!name) errors.name = "Name is required";
  else if (name.length > NAME_MAX_LENGTH) errors.name = `Name must be at most ${NAME_MAX_LENGTH} characters`;

  return result({ name }, errors);
}

/** About 300KB of image bytes; the client resizes pictures well below this. */
export const AVATAR_MAX_LENGTH = 400_000;
const AVATAR_PATTERN = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/;

/** PUT /account/avatar body: `{ image }`, a base64 PNG, JPEG, WebP or GIF data URL. */
export function validateAvatar(body: unknown): Result<{ image: string }> {
  const input = readBody(body);
  const errors: FieldErrors = {};

  const image = typeof input.image === "string" ? input.image : "";
  if (!image) errors.image = "Choose an image to upload";
  else if (image.length > AVATAR_MAX_LENGTH) errors.image = "Image is too large";
  else if (!AVATAR_PATTERN.test(image)) errors.image = "Use a PNG, JPEG, WebP or GIF image";

  return result({ image }, errors);
}

function readCurrentPassword(input: Record<string, unknown>, errors: FieldErrors): string {
  const currentPassword = typeof input.currentPassword === "string" ? input.currentPassword : "";
  if (!currentPassword) errors.currentPassword = "Enter your current password";
  return currentPassword;
}

/** PATCH /account/email body: `{ email, currentPassword }`. */
export function validateEmailChange(body: unknown): Result<{ email: string; currentPassword: string }> {
  const input = readBody(body);
  const errors: FieldErrors = {};

  const email = typeof input.email === "string" ? normalizeEmail(input.email) : "";
  if (!email) errors.email = "Email is required";
  else if (email.length > EMAIL_MAX_LENGTH || !EMAIL_PATTERN.test(email)) {
    errors.email = "Please enter a valid email address";
  }
  const currentPassword = readCurrentPassword(input, errors);

  return result({ email, currentPassword }, errors);
}

/** PATCH /account/password body: `{ currentPassword, newPassword }`, the new one following the sign-up rules. */
export function validatePasswordChange(body: unknown): Result<{ currentPassword: string; newPassword: string }> {
  const input = readBody(body);
  const errors: FieldErrors = {};

  const currentPassword = readCurrentPassword(input, errors);
  const newPassword = typeof input.newPassword === "string" ? input.newPassword : "";
  if (!newPassword) errors.newPassword = "Enter a new password";
  else if (newPassword.length < PASSWORD_MIN_LENGTH) {
    errors.newPassword = `Password must be at least ${PASSWORD_MIN_LENGTH} characters`;
  } else if (newPassword.length > PASSWORD_MAX_LENGTH) {
    errors.newPassword = `Password must be at most ${PASSWORD_MAX_LENGTH} characters`;
  } else if (newPassword === currentPassword) {
    errors.newPassword = "Choose a password you haven't used here";
  }

  return result({ currentPassword, newPassword }, errors);
}

/** DELETE /account body: `{ password }`. */
export function validateAccountDeletion(body: unknown): Result<{ password: string }> {
  const input = readBody(body);
  const errors: FieldErrors = {};

  const password = typeof input.password === "string" ? input.password : "";
  if (!password) errors.password = "Enter your password to confirm";

  return result({ password }, errors);
}
