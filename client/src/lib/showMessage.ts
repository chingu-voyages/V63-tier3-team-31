import { toast } from "sonner";
import { ApiError } from "./ApiError";

type MessageType = "success" | "error" | "warning" | "info";

export function showMessage(
  type: MessageType,
  message: string,
  id?: string,
) {
  toast[type](message, { id });
}

export function showApiError(error: unknown, id?: string) {
  const message =
    error instanceof ApiError
      ? error.message
      : "Something went wrong. Please try again.";

  showMessage("error", message, id);
}