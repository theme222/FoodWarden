import { Hono } from "hono";
import {
  createAuth,
  createSignedSessionForEmail,
  isDevBypassEnabled,
  isGoogleAuthEnabled,
} from "../lib/auth";
import { normalizeEmail } from "../lib/fridges";
import type { ApiErrorEnvelope, AppBindings } from "../types";

export const authRoutes = new Hono<{ Bindings: AppBindings }>();

authRoutes.get("/health", async (c) => {
  const row = await c.env.DB.prepare("SELECT 1 AS ok").first<{ ok: number }>();
  if (row?.ok !== 1) {
    return c.json<ApiErrorEnvelope>(
      { error: "INTERNAL_ERROR", message: "Database health check failed." },
      500,
    );
  }
  return c.json({ ok: true, database: "ok" });
});

authRoutes.get("/auth/config", (c) => {
  c.header("Cache-Control", "private, no-store");
  return c.json({
    googleEnabled: isGoogleAuthEnabled(c.env),
    devLoginEnabled: isDevBypassEnabled(c.env),
  });
});

authRoutes.post("/auth/dev-login", async (c) => {
  c.header("Cache-Control", "private, no-store");
  if (!isDevBypassEnabled(c.env)) {
    return c.json<ApiErrorEnvelope>(
      { error: "NOT_FOUND", message: "Unknown API route." },
      404,
    );
  }

  const email = normalizeEmail(c.env.DEV_AUTH_BYPASS_EMAIL ?? "");
  if (!email) {
    return c.json<ApiErrorEnvelope>(
      { error: "INTERNAL_ERROR", message: "DEV_AUTH_BYPASS_EMAIL is invalid." },
      500,
    );
  }

  const { cookieHeader } = await createSignedSessionForEmail(c.env, c.req.url, {
    email,
    name: "Local Developer",
  });
  c.header("Set-Cookie", cookieHeader);
  return c.json({ ok: true, email });
});

authRoutes.on(["GET", "POST"], "/auth/*", (c) => {
  return createAuth(c.env, c.req.url).handler(c.req.raw);
});
