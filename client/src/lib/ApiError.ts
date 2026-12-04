export class ApiError extends Error {
  status?: number;
  /** The parsed JSON error body the server sent, if any (e.g. `{ error, fields }`). */
  data?: unknown;

  constructor(message: string, status?: number, data?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}
