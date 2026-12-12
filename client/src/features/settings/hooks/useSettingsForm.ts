import { useState } from "react";
import { ApiError } from "@/lib/ApiError";
import { showApiError } from "@/lib/showMessage";

export type FieldErrors = Record<string, string>;

/** Reads `{ error, fields }` from a failed request's JSON body. */
function readApiError(error: unknown): { message?: string; fields: FieldErrors } {
  if (!(error instanceof ApiError) || !error.data || typeof error.data !== "object") return { fields: {} };
  const data = error.data as { error?: unknown; fields?: unknown };
  return {
    message: typeof data.error === "string" ? data.error : undefined,
    fields: data.fields && typeof data.fields === "object" ? (data.fields as FieldErrors) : {},
  };
}

/**
 * Pending state and inline field errors for one Settings form. Server field errors land
 * next to their inputs; any other failure is shown as a toast with the server's message.
 */
export function useSettingsForm() {
  const [pending, setPending] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  async function run(action: () => Promise<void>) {
    setPending(true);
    setFieldErrors({});
    try {
      await action();
    } catch (error) {
      const { message, fields } = readApiError(error);
      if (Object.keys(fields).length) setFieldErrors(fields);
      else showApiError(message ? new ApiError(message) : error);
    } finally {
      setPending(false);
    }
  }

  return { pending, fieldErrors, setFieldErrors, run };
}
