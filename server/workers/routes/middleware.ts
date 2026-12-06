import type { Context } from "hono";
import { HTTPException } from "hono/http-exception";
import { getAuthenticatedUser, type AuthenticatedUser } from "../lib/auth";
import {
  getMemberRole,
  isValidFridgeId,
  type MemberRole,
} from "../lib/fridges";
import {
  extractBearerToken,
  findGatewayFridgeId,
  sha256Hex,
} from "../lib/gateway";
import { readLimitedBody } from "../lib/line-pairing";
import type { ApiErrorEnvelope, AppBindings } from "../types";

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function parseJsonBody(
  c: Context<{ Bindings: AppBindings }>,
): Promise<unknown> {
  const path = c.req.path;
  const limit =
    path === "/api/telemetry"
      ? 16 * 1024 * 1024
      : path === "/api/door_events"
        ? 2 * 1024 * 1024
        : path === "/api/status"
          ? 512 * 1024
          : c.req.method === "POST" &&
              /^\/api\/fridges\/[^/]+\/inventory$/.test(path)
            ? 2_000_000 + 64 * 1024
            : 64 * 1024;
  const bytes = await readLimitedBody(c.req.raw, limit);
  if (!bytes)
    throw new HTTPException(413, {
      message: "JSON body exceeds this endpoint's byte limit.",
    });
  try {
    return JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(bytes),
    ) as unknown;
  } catch {
    return undefined;
  }
}

export function ownerRevoked(c: Context<{ Bindings: AppBindings }>) {
  return c.json(
    { error: "FORBIDDEN", message: "Owner permission was revoked." },
    403,
  );
}

export async function requireGatewayFridge(
  c: Context<{ Bindings: AppBindings }>,
): Promise<string | Response> {
  if (c.req.method !== "POST") {
    c.header("Allow", "POST");
    return c.json<ApiErrorEnvelope>(
      { error: "METHOD_NOT_ALLOWED", message: "Use POST for gateway reports." },
      405,
    );
  }

  const token = extractBearerToken(c.req.header("Authorization"));
  if (!token) {
    return c.json<ApiErrorEnvelope>(
      { error: "UNAUTHORIZED", message: "A Bearer token is required." },
      401,
    );
  }

  const tokenHash = await sha256Hex(token);
  const fridgeId = await findGatewayFridgeId(c.env.DB, tokenHash);
  if (!fridgeId) {
    return c.json<ApiErrorEnvelope>(
      { error: "INVALID_TOKEN", message: "The gateway token is invalid." },
      403,
    );
  }

  return fridgeId;
}

export function enforceTrustedOrigin<E extends { Bindings: AppBindings }>(
  c: Context<E>,
): Response | null {
  const isUpgrade = c.req.header("Upgrade")?.toLowerCase() === "websocket";
  if ((c.req.method === "GET" || c.req.method === "HEAD") && !isUpgrade) {
    return null;
  }
  const origin = c.req.header("Origin");
  if (!origin) return null;
  const allowed = new Set([new URL(c.env.BETTER_AUTH_URL || c.req.url).origin]);
  if (c.env.APP_ENV === "development") {
    for (const url of [
      "http://localhost:5173",
      "http://127.0.0.1:5173",
      "http://localhost:8787",
      "http://127.0.0.1:8787",
    ]) {
      allowed.add(url);
    }
  }
  if (!allowed.has(origin)) {
    return c.json<ApiErrorEnvelope>(
      { error: "FORBIDDEN", message: "Untrusted origin." },
      403,
    );
  }
  return null;
}

export async function requireUser(
  c: Context<{ Bindings: AppBindings }>,
): Promise<AuthenticatedUser | Response> {
  const isUpgrade = c.req.header("Upgrade")?.toLowerCase() === "websocket";
  if (!isUpgrade) {
    c.header("Cache-Control", "private, no-store");
  }
  const user = await getAuthenticatedUser(c.env, c.req.raw);
  if (!user) {
    return c.json<ApiErrorEnvelope>(
      { error: "UNAUTHORIZED", message: "Authentication is required." },
      401,
    );
  }
  const csrfError = enforceTrustedOrigin(c);
  if (csrfError) return csrfError;
  return user;
}

export async function requireFridgeRole(
  c: Context<{ Bindings: AppBindings }>,
  required: MemberRole | "any",
): Promise<
  { user: AuthenticatedUser; fridgeId: string; role: MemberRole } | Response
> {
  const user = await requireUser(c);
  if (user instanceof Response) return user;

  const fridgeId = c.req.param("fridgeId") ?? "";
  if (!isValidFridgeId(fridgeId)) {
    return c.json<ApiErrorEnvelope>(
      { error: "NOT_FOUND", message: "Fridge not found." },
      404,
    );
  }

  const role = await getMemberRole(c.env.DB, fridgeId, user.email);
  if (!role || (required === "owner" && role !== "owner")) {
    return c.json<ApiErrorEnvelope>(
      { error: "FORBIDDEN", message: "Insufficient fridge permissions." },
      403,
    );
  }

  return { user, fridgeId, role };
}
