const SENSITIVE_KEY_RE =
  /token|secret|password|cookie|authorization|api_key|apikey|signing_key|signature|private_key/i;
const EMAIL_KEY_RE = /email/i;
const BEARER_RE = /\bBearer\s+[A-Za-z0-9._~+/=-]+/gi;
const GOOGLE_API_KEY_RE = /\bAIza[0-9A-Za-z_-]{20,}/g;
const EMAIL_VALUE_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const COOKIE_VALUE_RE = /\bcookie\s*[:=]\s*[^\s;]+/gi;
const MAX_STRING_LEN = 300;
const MAX_DEPTH = 3;

function scrubString(input: string): string {
  const scrubbed = input
    .replace(BEARER_RE, "Bearer [REDACTED]")
    .replace(GOOGLE_API_KEY_RE, "[REDACTED_KEY]")
    .replace(EMAIL_VALUE_RE, "[REDACTED_EMAIL]")
    .replace(COOKIE_VALUE_RE, "cookie=[REDACTED]");
  if (scrubbed.length <= MAX_STRING_LEN) return scrubbed;
  return `${scrubbed.slice(0, MAX_STRING_LEN)}...[truncated]`;
}

function sanitizeValue(key: string, value: unknown, depth: number): unknown {
  if (SENSITIVE_KEY_RE.test(key)) return "[REDACTED]";
  if (EMAIL_KEY_RE.test(key)) return "[REDACTED_EMAIL]";
  if (value === null || typeof value === "number" || typeof value === "boolean")
    return value;
  if (typeof value === "bigint") return value.toString();
  if (typeof value === "string") return scrubString(value);
  if (value instanceof Error) {
    return {
      name: value.name,
      message: scrubString(value.message),
    };
  }
  if (depth >= MAX_DEPTH) return "[Truncated]";
  if (Array.isArray(value)) {
    return value
      .slice(0, 20)
      .map((entry) => sanitizeValue("", entry, depth + 1));
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v === undefined) continue;
      out[k] = sanitizeValue(k, v, depth + 1);
    }
    return out;
  }
  return undefined;
}

export function sanitizeLogFields(
  fields: Record<string, unknown>,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined) continue;
    const sanitized = sanitizeValue(key, value, 0);
    if (sanitized !== undefined) out[key] = sanitized;
  }
  return out;
}

function emitLog(
  level: "info" | "warn" | "error",
  event: string,
  fields: Record<string, unknown> = {},
): void {
  const line = JSON.stringify({
    ts: new Date().toISOString(),
    level,
    event,
    ...sanitizeLogFields(fields),
  });
  if (level === "error") {
    console.error(line);
  } else if (level === "warn") {
    console.warn(line);
  } else {
    console.info(line);
  }
}

export function logInfo(
  event: string,
  fields: Record<string, unknown> = {},
): void {
  emitLog("info", event, fields);
}

export function logWarn(
  event: string,
  fields: Record<string, unknown> = {},
): void {
  emitLog("warn", event, fields);
}

export function logError(
  event: string,
  fields: Record<string, unknown> = {},
): void {
  emitLog("error", event, fields);
}
