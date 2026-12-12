export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;
export const EMAIL_MAX_LENGTH = 255;
export const NAME_MAX_LENGTH = 100;

/** A light syntax check; ownership of the address is not verified. */
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface Credentials {
  email: string;
  password: string;
}

export interface SignUpInput extends Credentials {
  name: string | null;
}

export type AuthFieldErrors = Partial<Record<keyof SignUpInput, string>>;

type Result<T> = { ok: true; value: T } | { ok: false; errors: AuthFieldErrors };

/** Emails are matched case-insensitively, so they are stored trimmed and lowercased. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function readBody(body: unknown): Record<string, unknown> {
  return body && typeof body === "object" ? (body as Record<string, unknown>) : {};
}

function result<T>(value: T, errors: AuthFieldErrors): Result<T> {
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, value };
}

/** POST /auth/register body: `{ email, password, name? }`. */
export function validateSignUp(body: unknown): Result<SignUpInput> {
  const input = readBody(body);
  const errors: AuthFieldErrors = {};

  const email = typeof input.email === "string" ? normalizeEmail(input.email) : "";
  if (!email) errors.email = "Email is required";
  else if (email.length > EMAIL_MAX_LENGTH || !EMAIL_PATTERN.test(email)) {
    errors.email = "Please enter a valid email address";
  }

  const password = typeof input.password === "string" ? input.password : "";
  if (!password) errors.password = "Password is required";
  else if (password.length < PASSWORD_MIN_LENGTH) {
    errors.password = `Password must be at least ${PASSWORD_MIN_LENGTH} characters`;
  } else if (password.length > PASSWORD_MAX_LENGTH) {
    errors.password = `Password must be at most ${PASSWORD_MAX_LENGTH} characters`;
  }

  let name: string | null = null;
  if (input.name !== undefined && input.name !== null) {
    if (typeof input.name !== "string") {
      errors.name = "Name must be text";
    } else {
      name = input.name.trim() || null;
      if (name && name.length > NAME_MAX_LENGTH) {
        errors.name = `Name must be at most ${NAME_MAX_LENGTH} characters`;
      }
    }
  }

  return result({ email, password, name }, errors);
}

/** POST /auth/login body: `{ email, password }`. Only checks presence, never the sign-up rules. */
export function validateLogin(body: unknown): Result<Credentials> {
  const input = readBody(body);
  const errors: AuthFieldErrors = {};

  const email = typeof input.email === "string" ? normalizeEmail(input.email) : "";
  if (!email) errors.email = "Email is required";

  const password = typeof input.password === "string" ? input.password : "";
  if (!password) errors.password = "Password is required";

  return result({ email, password }, errors);
}
