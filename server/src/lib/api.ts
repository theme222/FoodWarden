import type { SWRConfiguration } from "swr";
import { words } from "@/i18n/words";
import type { Language } from "@/lib/types";

export class ApiRequestError extends Error {
  constructor(
    public readonly status: number,
    public readonly code?: string,
  ) {
    super(`API request failed (${status})`);
  }
}

export function isAccessError(error: unknown): error is ApiRequestError {
  return (
    error instanceof ApiRequestError && [401, 403, 404].includes(error.status)
  );
}

const CODE_PATTERN = /^[A-Z0-9_]{2,40}$/;

export async function readApiError(
  response: Response,
): Promise<ApiRequestError> {
  let code: string | undefined;
  try {
    const body: unknown = await response.clone().json();
    if (
      typeof body === "object" &&
      body !== null &&
      "error" in body &&
      typeof body.error === "string" &&
      CODE_PATTERN.test(body.error)
    ) {
      code = body.error;
    }
  } catch {
    /* Non-JSON error bodies map from HTTP status only. */
  }
  return new ApiRequestError(response.status, code);
}

export function apiErrorMessage(
  error: unknown,
  language: Language,
  fallback?: string,
): string {
  const t = words[language];
  if (!(error instanceof ApiRequestError)) return fallback ?? t.actionFailed;
  if (error.status >= 500) return t.errServer;

  switch (error.code) {
    case "UNAUTHORIZED":
    case "INVALID_TOKEN":
      return t.errUnauthorized;
    case "FORBIDDEN":
      return t.errForbidden;
    case "NOT_FOUND":
    case "PHOTO_NOT_FOUND":
      return t.errNotFound;
    case "CONFLICT":
      return t.errConflict;
    case "PAYLOAD_TOO_LARGE":
      return t.errPayloadTooLarge;
    case "UNIDENTIFIABLE":
      return t.errUnidentifiable;
    case "RATE_LIMITED":
      return t.errRateLimited;
    case "INVALID_PAYLOAD":
    case "INVALID_RANGE":
      return t.errInvalidInput;
    default:
      break;
  }

  switch (error.status) {
    case 401:
      return t.errUnauthorized;
    case 403:
      return t.errForbidden;
    case 404:
      return t.errNotFound;
    case 409:
      return t.errConflict;
    case 413:
      return t.errPayloadTooLarge;
    case 429:
      return t.errRateLimited;
    default:
      return fallback ?? t.actionFailed;
  }
}

export async function getJson<T>(
  url: string,
  parse: (value: unknown) => T,
): Promise<T> {
  const response = await fetch(url, { credentials: "same-origin" });
  if (!response.ok) throw await readApiError(response);
  return parse(await response.json());
}

export const swrOptions: SWRConfiguration = {
  revalidateOnFocus: false,
  dedupingInterval: 15_000,
  errorRetryCount: 3,
  errorRetryInterval: 2000,
  shouldRetryOnError: (error) => !isAccessError(error),
};
