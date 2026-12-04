import { Hono } from "hono";
import {
  createFridge,
  deleteFridge,
  getFridgeSettings,
  listUserFridges,
  normalizeEmail,
  removeFridgeMember,
  rotateGatewayToken,
  updateFridgeSettings,
  upsertFridgeMember,
  type MemberRole,
} from "../lib/fridges";
import { recordAudit } from "../lib/audit";
import { notifyFridgeRoom } from "../lib/room";
import type { ApiErrorEnvelope, AppBindings } from "../types";
import {
  isRecord,
  ownerRevoked,
  parseJsonBody,
  requireFridgeRole,
  requireUser,
} from "./middleware";

export const fridgesRoutes = new Hono<{ Bindings: AppBindings }>();

fridgesRoutes.get("/fridges", async (c) => {
  const user = await requireUser(c);
  if (user instanceof Response) return user;
  const fridges = await listUserFridges(c.env.DB, user.email);
  return c.json({ fridges });
});

fridgesRoutes.post("/fridges", async (c) => {
  const user = await requireUser(c);
  if (user instanceof Response) return user;

  const body = await parseJsonBody(c);
  const rawName = isRecord(body) ? body.name : undefined;
  const name = typeof rawName === "string" ? rawName.trim() : "";
  if (!name || name.length > 80) {
    return c.json<ApiErrorEnvelope>(
      {
        error: "INVALID_PAYLOAD",
        message: "Fridge name must be 1 to 80 characters.",
      },
      400,
    );
  }

  const nowS = Math.floor(Date.now() / 1000);
  const created = await createFridge(c.env.DB, user.email, name, nowS, user.id);
  return c.json(created, 201);
});

fridgesRoutes.get("/fridges/:fridgeId/ws", async (c) => {
  if (c.req.header("Upgrade")?.toLowerCase() !== "websocket") {
    return c.json<ApiErrorEnvelope>(
      { error: "INVALID_PAYLOAD", message: "Expected WebSocket upgrade." },
      426,
    );
  }

  const auth = await requireFridgeRole(c, "any");
  if (auth instanceof Response) return auth;

  const id = c.env.FRIDGE_ROOM.idFromName(auth.fridgeId);
  const stub = c.env.FRIDGE_ROOM.get(id);
  const headers = new Headers(c.req.raw.headers);
  headers.set("x-fw-user-email", auth.user.email);
  headers.set("x-fw-user-id", auth.user.id);
  headers.set("x-fw-session-id", auth.user.sessionId);
  headers.set("x-fw-fridge-id", auth.fridgeId);

  return stub.fetch(new Request(c.req.raw, { headers }));
});

fridgesRoutes.patch("/fridges/:fridgeId", async (c) => {
  const auth = await requireFridgeRole(c, "owner");
  if (auth instanceof Response) return auth;

  const body = await parseJsonBody(c);
  if (!isRecord(body)) {
    return c.json<ApiErrorEnvelope>(
      { error: "INVALID_PAYLOAD", message: "Expected JSON object." },
      400,
    );
  }

  let name: string | undefined;
  if (body.name !== undefined) {
    if (
      typeof body.name !== "string" ||
      !body.name.trim() ||
      body.name.trim().length > 80
    ) {
      return c.json<ApiErrorEnvelope>(
        {
          error: "INVALID_PAYLOAD",
          message: "Fridge name must be 1 to 80 characters.",
        },
        400,
      );
    }
    name = body.name.trim();
  }

  if (Object.hasOwn(body, "line_target_id")) {
    return c.json(
      {
        error: "INVALID_PAYLOAD",
        message:
          "Use verified LINE pairing or the dedicated disconnect endpoint.",
      },
      400,
    );
  }

  if (name === undefined) {
    return c.json<ApiErrorEnvelope>(
      { error: "INVALID_PAYLOAD", message: "No editable fields provided." },
      400,
    );
  }

  const nowS = Math.floor(Date.now() / 1000);
  if (
    !(await updateFridgeSettings(
      c.env.DB,
      auth.fridgeId,
      { name },
      nowS,
      auth.user.email,
    ))
  )
    return ownerRevoked(c);
  await recordAudit(c.env.DB, {
    fridgeId: auth.fridgeId,
    actorEmail: auth.user.email,
    actorUserId: auth.user.id,
    action: "fridge_settings_updated",
    detail: { updated_name: true },
    createdAtS: nowS,
  });
  return c.json({ ok: true });
});

fridgesRoutes.delete("/fridges/:fridgeId", async (c) => {
  const auth = await requireFridgeRole(c, "owner");
  if (auth instanceof Response) return auth;

  if (
    !(await deleteFridge(
      c.env.DB,
      c.env.PHOTOS,
      auth.fridgeId,
      auth.user.email,
    ))
  )
    return ownerRevoked(c);
  await recordAudit(c.env.DB, {
    fridgeId: auth.fridgeId,
    actorEmail: auth.user.email,
    actorUserId: auth.user.id,
    action: "fridge_deleted",
  });
  await notifyFridgeRoom(c.env, auth.fridgeId, { type: "fridge_deleted" });
  return c.json({ ok: true, deleted: true });
});

fridgesRoutes.get("/fridges/:fridgeId/settings", async (c) => {
  const auth = await requireFridgeRole(c, "owner");
  if (auth instanceof Response) return auth;

  const settings = await getFridgeSettings(
    c.env.DB,
    auth.fridgeId,
    auth.user.email,
  );
  if (!settings) {
    return c.json<ApiErrorEnvelope>(
      { error: "NOT_FOUND", message: "Fridge not found." },
      404,
    );
  }
  return c.json(settings);
});

fridgesRoutes.put("/fridges/:fridgeId/settings", async (c) => {
  const auth = await requireFridgeRole(c, "owner");
  if (auth instanceof Response) return auth;

  const body = await parseJsonBody(c);
  if (!isRecord(body)) {
    return c.json<ApiErrorEnvelope>(
      { error: "INVALID_PAYLOAD", message: "Expected JSON object." },
      400,
    );
  }

  let name: string | undefined;
  if (body.name !== undefined) {
    if (
      typeof body.name !== "string" ||
      !body.name.trim() ||
      body.name.trim().length > 80
    ) {
      return c.json<ApiErrorEnvelope>(
        {
          error: "INVALID_PAYLOAD",
          message: "Fridge name must be 1 to 80 characters.",
        },
        400,
      );
    }
    name = body.name.trim();
  }

  if (Object.hasOwn(body, "line_target_id")) {
    return c.json(
      {
        error: "INVALID_PAYLOAD",
        message:
          "Use verified LINE pairing or the dedicated disconnect endpoint.",
      },
      400,
    );
  }

  let geminiApiKey: string | null | undefined;
  if (body.gemini_api_key !== undefined) {
    if (body.gemini_api_key === null || body.gemini_api_key === "") {
      geminiApiKey = null;
    } else if (
      typeof body.gemini_api_key === "string" &&
      body.gemini_api_key.trim().length <= 256
    ) {
      geminiApiKey = body.gemini_api_key.trim();
    } else {
      return c.json<ApiErrorEnvelope>(
        { error: "INVALID_PAYLOAD", message: "Invalid gemini_api_key." },
        400,
      );
    }
  }

  if (name === undefined && geminiApiKey === undefined) {
    return c.json<ApiErrorEnvelope>(
      { error: "INVALID_PAYLOAD", message: "No settings fields provided." },
      400,
    );
  }

  const nowS = Math.floor(Date.now() / 1000);
  if (
    !(await updateFridgeSettings(
      c.env.DB,
      auth.fridgeId,
      { name, gemini_api_key: geminiApiKey },
      nowS,
      auth.user.email,
    ))
  )
    return ownerRevoked(c);
  const updated = await getFridgeSettings(
    c.env.DB,
    auth.fridgeId,
    auth.user.email,
  );
  if (!updated) return ownerRevoked(c);
  await recordAudit(c.env.DB, {
    fridgeId: auth.fridgeId,
    actorEmail: auth.user.email,
    actorUserId: auth.user.id,
    action: "fridge_settings_updated",
    detail: {
      updated_name: name !== undefined,
      updated_gemini_key: geminiApiKey !== undefined,
      cleared_gemini_key: geminiApiKey === null,
    },
    createdAtS: nowS,
  });
  return c.json(updated);
});

fridgesRoutes.post("/fridges/:fridgeId/gateway-token/rotate", async (c) => {
  const auth = await requireFridgeRole(c, "owner");
  if (auth instanceof Response) return auth;

  const nowS = Math.floor(Date.now() / 1000);
  const gatewayToken = await rotateGatewayToken(
    c.env.DB,
    auth.fridgeId,
    nowS,
    auth.user.email,
  );
  if (!gatewayToken) return ownerRevoked(c);
  await recordAudit(c.env.DB, {
    fridgeId: auth.fridgeId,
    actorEmail: auth.user.email,
    actorUserId: auth.user.id,
    action: "gateway_token_rotated",
    createdAtS: nowS,
  });
  return c.json({ gateway_token: gatewayToken });
});

fridgesRoutes.post("/fridges/:fridgeId/members", async (c) => {
  const auth = await requireFridgeRole(c, "owner");
  if (auth instanceof Response) return auth;

  const body = await parseJsonBody(c);
  if (!isRecord(body) || typeof body.email !== "string") {
    return c.json<ApiErrorEnvelope>(
      { error: "INVALID_PAYLOAD", message: "Expected member email." },
      400,
    );
  }

  const email = normalizeEmail(body.email);
  if (!email) {
    return c.json<ApiErrorEnvelope>(
      { error: "INVALID_PAYLOAD", message: "Invalid email address." },
      400,
    );
  }

  const role: MemberRole = body.role === "owner" ? "owner" : "member";
  if (
    body.role !== undefined &&
    body.role !== "owner" &&
    body.role !== "member"
  ) {
    return c.json<ApiErrorEnvelope>(
      { error: "INVALID_PAYLOAD", message: "Role must be owner or member." },
      400,
    );
  }

  const nowS = Math.floor(Date.now() / 1000);
  const status = await upsertFridgeMember(
    c.env.DB,
    auth.fridgeId,
    email,
    role,
    nowS,
    auth.user.email,
  );
  if (status === "forbidden")
    return c.json(
      { error: "FORBIDDEN", message: "Owner permission was revoked." },
      403,
    );
  if (status === "last_owner") {
    return c.json<ApiErrorEnvelope>(
      { error: "CONFLICT", message: "Cannot demote the last fridge owner." },
      409,
    );
  }
  await recordAudit(c.env.DB, {
    fridgeId: auth.fridgeId,
    actorEmail: auth.user.email,
    actorUserId: auth.user.id,
    action: "member_upserted",
    detail: { member_email: email, role },
    createdAtS: nowS,
  });
  return c.json({ ok: true, email, role }, 201);
});

fridgesRoutes.delete("/fridges/:fridgeId/members/:email", async (c) => {
  const auth = await requireFridgeRole(c, "owner");
  if (auth instanceof Response) return auth;

  const email = normalizeEmail(decodeURIComponent(c.req.param("email") ?? ""));
  if (!email) {
    return c.json<ApiErrorEnvelope>(
      { error: "INVALID_PAYLOAD", message: "Invalid member email." },
      400,
    );
  }

  const outcome = await removeFridgeMember(
    c.env.DB,
    auth.fridgeId,
    email,
    auth.user.email,
  );
  if (outcome === "forbidden")
    return c.json(
      { error: "FORBIDDEN", message: "Owner permission was revoked." },
      403,
    );
  if (outcome === "not_found") {
    return c.json<ApiErrorEnvelope>(
      { error: "NOT_FOUND", message: "Member not found." },
      404,
    );
  }
  if (outcome === "last_owner") {
    return c.json<ApiErrorEnvelope>(
      { error: "CONFLICT", message: "Cannot remove the last fridge owner." },
      409,
    );
  }

  await recordAudit(c.env.DB, {
    fridgeId: auth.fridgeId,
    actorEmail: auth.user.email,
    actorUserId: auth.user.id,
    action: "member_removed",
    detail: { member_email: email },
  });
  await notifyFridgeRoom(c.env, auth.fridgeId, {
    type: "member_revoked",
    email,
  });
  return c.json({ ok: true, deleted: true });
});
