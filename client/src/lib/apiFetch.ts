import { ApiError } from "./ApiError";

export async function apiFetch<T = void>(
    endpoint: string,
    options: RequestInit = {},
): Promise<T> {
    let response: Response;

    try {
        response = await fetch(endpoint, {
            ...options,
            credentials: "include",
        });
    } catch {
        throw new ApiError("Connection lost. Please try again");
    }

    if (!response.ok) {
        throw new ApiError(
            "Something went wrong. Please try again",
            response.status,
        );
    }

    // No response body
    if (response.status === 204 || response.status === 205) {
        return undefined as T;
    }

    // Parse JSON only if a body is expected
    const body = await response.text();

    if (!body) {
        return undefined as T;
    }

    return JSON.parse(body) as T;
}