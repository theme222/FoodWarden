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

export function isAuthError(error: unknown): error is ApiRequestError {
  return error instanceof ApiRequestError && error.status === 401;
}

export function isMembershipAccessError(
  error: unknown,
): error is ApiRequestError {
  return (
    error instanceof ApiRequestError &&
    (error.status === 403 || error.status === 404)
  );
}

export function isAccessError(error: unknown): error is ApiRequestError {
  return isAuthError(error) || isMembershipAccessError(error);
}

const SESSION_EXPIRED_COOLDOWN_MS = 1500;
const sessionExpiredListeners = new Set<() => void>();
let lastSessionExpiredAt = -Infinity;

export function subscribeSessionExpired(listener: () => void): () => void {
  sessionExpiredListeners.add(listener);
  return () => {
    sessionExpiredListeners.delete(listener);
  };
}

function notifySessionExpired(nowMs = Date.now()): void {
  if (nowMs - lastSessionExpiredAt < SESSION_EXPIRED_COOLDOWN_MS) return;
  lastSessionExpiredAt = nowMs;
  for (const listener of sessionExpiredListeners) {
    listener();
  }
}

export function resetSessionExpiredCooldownForTest(): void {
  lastSessionExpiredAt = -Infinity;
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
  if (
    response.status === 401 &&
    !/\/api\/auth(\/|$)/.test(response.url || "")
  ) {
    notifySessionExpired();
  }
  return new ApiRequestError(response.status, code);
}

export function apiErrorMessage(
  error: unknown,
  language: Language,
  fallback?: string,
): string {
  const t = words[language];
  if (
    error instanceof Error &&
    (error.name === "TimeoutError" || error.name === "AbortError")
  ) {
    return language === "th"
      ? "การเชื่อมต่อหมดเวลา กรุณาลองใหม่"
      : "Request timed out. Please try again.";
  }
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
    case 400:
    case 422:
      return t.errInvalidInput;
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
  const signal =
    typeof AbortSignal !== "undefined" &&
    typeof AbortSignal.timeout === "function"
      ? AbortSignal.timeout(15_000)
      : undefined;
  const response = await fetch(url, { credentials: "same-origin", signal });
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
