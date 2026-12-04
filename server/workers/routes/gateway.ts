import { Hono, type Context } from "hono";
import {
  commitCameraCheckIn,
  listCheckOutCandidateRows,
  listExistingProducts,
  parseCheckInCommit,
  parseCheckOutCommit,
  parseMultipartJpeg,
  resolveCheckOutDraft,
  toPromptCandidates,
} from "../lib/ai-inventory";
import { InferenceQuotaError, withInferenceQuota } from "../lib/ai-quota";
import { processAlertJobs } from "../lib/alert-jobs";
import { getAuthenticatedUser } from "../lib/auth";
import { ingestDoorEvents, parseDoorEvents } from "../lib/door-events";
import { getMemberRole } from "../lib/fridges";
import { sha256Hex } from "../lib/gateway";
import {
  addDaysToIsoDate,
  bangkokIsoDate,
  classifyCheckInImage,
  GeminiUnavailableError,
  matchCheckOutImage,
  resolveFridgeGeminiKey,
} from "../lib/gemini";
import { CATEGORY_TH_MAP, deleteInventoryItem } from "../lib/inventory";
import {
  dispatchLineOutbox,
  maybeSendDoorSafetyAlerts,
  maybeSendTelemetryAlerts,
} from "../lib/line";
import { requireOperationId, runDraftOperation } from "../lib/operations";
import {
  dispatchPersonalOutbox,
  personalDoorAlerts,
  personalTelemetryAlerts,
} from "../lib/personal-notifications";
import { notifyFridgeRoom } from "../lib/room";
import { ingestStatus, parseStatus } from "../lib/status";
import { putImmutablePhoto, toStoragePath } from "../lib/storage";
import { ingestTelemetry, parseTelemetry } from "../lib/telemetry";
import type { ApiErrorEnvelope, AppBindings } from "../types";
import { parseJsonBody, requireGatewayFridge } from "./middleware";

export const gatewayRoutes = new Hono<{ Bindings: AppBindings }>();

gatewayRoutes.all("/inventory/checkin/draft", async (c) => {
  const auth = await requireGatewayFridge(c);
  if (auth instanceof Response) return auth;

  const operationId = requireOperationId(c.req.header("Idempotency-Key"));
  const parsed = await parseMultipartJpeg(c.req.raw);
  if (parsed.kind === "too_large") {
    return c.json<ApiErrorEnvelope>(
      {
        error: "PAYLOAD_TOO_LARGE",
        message: "Uploaded JPEG exceeds the 5 MB limit.",
      },
      413,
    );
  }
  if (parsed.kind === "invalid") {
    return c.json<ApiErrorEnvelope>(
      {
        error: "INVALID_PAYLOAD",
        message: "Expected multipart/form-data with a valid JPEG image field.",
      },
      400,
    );
  }

  const apiKey = await resolveFridgeGeminiKey(c.env.DB, auth, c.env);
  if (!apiKey) {
    return c.json<ApiErrorEnvelope>(
      {
        error: "SERVICE_UNAVAILABLE",
        message: "Gemini API key is not configured for this fridge.",
      },
      503,
    );
  }

  return runDraftOperation(
    c.env.DB,
    auth,
    "checkin",
    operationId,
    await sha256Hex(parsed.bytes),
    async () => {
      const nowS = Math.floor(Date.now() / 1000);
      let result;
      try {
        const products = await listExistingProducts(c.env.DB, auth);
        result = await withInferenceQuota(c.env, auth, () =>
          classifyCheckInImage(
            c.env,
            apiKey,
            parsed.bytes,
            nowS,
            undefined,
            products,
          ),
        );
      } catch (error) {
        if (error instanceof InferenceQuotaError) {
          c.header("Retry-After", "60");
          return c.json({ error: "RATE_LIMITED", message: error.message }, 429);
        }
        if (error instanceof GeminiUnavailableError) {
          return c.json<ApiErrorEnvelope>(
            { error: "SERVICE_UNAVAILABLE", message: error.message },
            503,
          );
        }
        throw error;
      }

      if (!result || !result.is_food || result.confidence < 0.6) {
        return c.json<ApiErrorEnvelope>(
          {
            error: "UNIDENTIFIABLE",
            message:
              "Item could not be reliably identified (confidence below 0.60 or non-food item).",
          },
          422,
        );
      }

      const cropKey = `food_crops/${auth}/crop_${crypto.randomUUID()}.jpg`;
      await putImmutablePhoto(c.env.PHOTOS, cropKey, parsed.bytes);
      if (result.unit_count > 1) {
        await c.env.DB.prepare(
          "INSERT INTO camera_checkin_packs(fridge_id, photo_path, unit_count) VALUES(?,?,?)",
        )
          .bind(auth, toStoragePath(cropKey), result.unit_count)
          .run();
      }

      const estimatedExpiryDate = addDaysToIsoDate(
        bangkokIsoDate(nowS),
        result.estimated_shelf_life_days,
      );

      return c.json({
        name_th: result.name_th,
        name_en: result.name_en,
        category: result.category,
        category_th: CATEGORY_TH_MAP[result.category],
        estimated_shelf_life_days: result.estimated_shelf_life_days,
        estimated_expiry_date: estimatedExpiryDate,
        storage_recommendation_th: result.storage_recommendation_th,
        storage_recommendation_en: result.storage_recommendation_en,
        image_storage_path: toStoragePath(cropKey),
        confidence: result.confidence,
      });
    },
  );
});

gatewayRoutes.all("/inventory/checkin", async (c) => {
  const auth = await requireGatewayFridge(c);
  if (auth instanceof Response) return auth;

  const operationId = requireOperationId(c.req.header("Idempotency-Key"));
  const body = await parseJsonBody(c);
  const payload = parseCheckInCommit(body, auth);
  if (!payload) {
    return c.json<ApiErrorEnvelope>(
      {
        error: "INVALID_PAYLOAD",
        message: "Expected a valid check-in commit payload.",
      },
      400,
    );
  }

  const nowS = Math.floor(Date.now() / 1000);
  const itemId = await commitCameraCheckIn(
    c.env.DB,
    auth,
    payload,
    nowS,
    operationId,
  );
  await notifyFridgeRoom(c.env, auth, {
    type: "inventory_changed",
    action: "created",
    itemId,
  });

  return c.json(
    {
      success: true,
      item_id: itemId,
      message: "Item successfully added to inventory.",
    },
    201,
  );
});

gatewayRoutes.all("/inventory/checkout/draft", async (c) => {
  const auth = await requireGatewayFridge(c);
  if (auth instanceof Response) return auth;

  const operationId = requireOperationId(c.req.header("Idempotency-Key"));
  const parsed = await parseMultipartJpeg(c.req.raw);
  if (parsed.kind === "too_large") {
    return c.json<ApiErrorEnvelope>(
      {
        error: "PAYLOAD_TOO_LARGE",
        message: "Uploaded JPEG exceeds the 5 MB limit.",
      },
      413,
    );
  }
  if (parsed.kind === "invalid") {
    return c.json<ApiErrorEnvelope>(
      {
        error: "INVALID_PAYLOAD",
        message: "Expected multipart/form-data with a valid JPEG image field.",
      },
      400,
    );
  }

  const apiKey = await resolveFridgeGeminiKey(c.env.DB, auth, c.env);
  if (!apiKey) {
    return c.json<ApiErrorEnvelope>(
      {
        error: "SERVICE_UNAVAILABLE",
        message: "Gemini API key is not configured for this fridge.",
      },
      503,
    );
  }

  return runDraftOperation(
    c.env.DB,
    auth,
    "checkout",
    operationId,
    await sha256Hex(parsed.bytes),
    async () => {
      const rows = await listCheckOutCandidateRows(c.env.DB, auth);
      let result;
      try {
        result = await withInferenceQuota(c.env, auth, () =>
          matchCheckOutImage(
            c.env,
            apiKey,
            parsed.bytes,
            toPromptCandidates(rows),
          ),
        );
      } catch (error) {
        if (error instanceof InferenceQuotaError) {
          c.header("Retry-After", "60");
          return c.json({ error: "RATE_LIMITED", message: error.message }, 429);
        }
        if (error instanceof GeminiUnavailableError) {
          return c.json<ApiErrorEnvelope>(
            { error: "SERVICE_UNAVAILABLE", message: error.message },
            503,
          );
        }
        throw error;
      }

      if (!result || result.confidence < 0.6) {
        return c.json<ApiErrorEnvelope>(
          {
            error: "UNIDENTIFIABLE",
            message:
              "Removed item could not be reliably identified (confidence below 0.60).",
          },
          422,
        );
      }

      return c.json(resolveCheckOutDraft(rows, result));
    },
  );
});

gatewayRoutes.all("/inventory/checkout", async (c) => {
  const auth = await requireGatewayFridge(c);
  if (auth instanceof Response) return auth;

  const body = await parseJsonBody(c);
  const payload = parseCheckOutCommit(body);
  if (!payload) {
    return c.json<ApiErrorEnvelope>(
      {
        error: "INVALID_PAYLOAD",
        message: "Expected a valid item_id to check out.",
      },
      400,
    );
  }

  const deleted = await deleteInventoryItem(
    c.env.DB,
    c.env.PHOTOS,
    auth,
    payload.item_id,
    "CAMERA",
  );
  if (!deleted) {
    return c.json<ApiErrorEnvelope>(
      { error: "NOT_FOUND", message: "Item not found." },
      404,
    );
  }

  await notifyFridgeRoom(c.env, auth, {
    type: "inventory_changed",
    action: "deleted",
    itemId: payload.item_id,
  });

  return c.json({
    success: true,
    item_id: payload.item_id,
    status: "deleted",
    message: "Item and associated image permanently removed from inventory.",
  });
});

async function authorizeCooldownBypass(
  c: Context<{ Bindings: AppBindings }>,
  fridgeId: string,
): Promise<{ ownerUserId: string } | Response | null> {
  const raw = c.req.query("bypass_cooldown");
  if (raw === undefined || raw === "" || raw === "0") return null;
  if (raw !== "1") {
    return c.json<ApiErrorEnvelope>(
      {
        error: "INVALID_PAYLOAD",
        message: "Invalid bypass_cooldown parameter.",
      },
      400,
    );
  }
  if (c.env.APP_ENV !== "development") {
    return c.json<ApiErrorEnvelope>(
      {
        error: "FORBIDDEN",
        message: "Cooldown bypass is disabled outside development.",
      },
      403,
    );
  }
  const user = await getAuthenticatedUser(c.env, c.req.raw);
  if (
    !user ||
    (await getMemberRole(c.env.DB, fridgeId, user.email)) !== "owner"
  ) {
    return c.json<ApiErrorEnvelope>(
      {
        error: "FORBIDDEN",
        message: "Cooldown bypass requires an authenticated fridge owner.",
      },
      403,
    );
  }
  return { ownerUserId: user.id };
}

async function clearScopedAlertCooldowns(
  db: D1Database,
  fridgeId: string,
  ownerUserId: string,
  scope: "telemetry" | "door",
): Promise<void> {
  // Never delete line_alert_events or user_line_events: replay receipts must remain intact.
  if (scope === "telemetry") {
    await db.batch([
      db
        .prepare(
          "DELETE FROM alert_cooldowns WHERE fridge_id = ? AND alert_type IN ('voc_high', 'temp_high')",
        )
        .bind(fridgeId),
      db
        .prepare(
          "DELETE FROM user_alert_cooldowns WHERE user_id = ? AND fridge_id = ? AND alert_type IN ('warm', 'spoil')",
        )
        .bind(ownerUserId, fridgeId),
    ]);
    return;
  }
  await db.batch([
    db
      .prepare(
        "DELETE FROM alert_cooldowns WHERE fridge_id = ? AND alert_type IN ('door_obstruction', 'door_timeout', 'door_fault_lockout', 'door_contradiction')",
      )
      .bind(fridgeId),
    db
      .prepare(
        "DELETE FROM user_alert_cooldowns WHERE user_id = ? AND fridge_id = ? AND alert_type = 'obstruct'",
      )
      .bind(ownerUserId, fridgeId),
  ]);
}

async function flushFridgeAlerts(
  env: AppBindings,
  fridgeId: string,
  nowS: number,
) {
  try {
    await processAlertJobs(env, nowS, fridgeId);
  } finally {
    await Promise.allSettled([
      dispatchLineOutbox(env, nowS, undefined, fridgeId),
      dispatchPersonalOutbox(env, nowS, undefined, fridgeId),
    ]);
  }
}

gatewayRoutes.all("/telemetry", async (c) => {
  const auth = await requireGatewayFridge(c);
  if (auth instanceof Response) return auth;

  const bypassAuth = await authorizeCooldownBypass(c, auth);
  if (bypassAuth instanceof Response) return bypassAuth;

  const body = await parseJsonBody(c);
  const samples = parseTelemetry(body);
  if (!samples) {
    return c.json<ApiErrorEnvelope>(
      {
        error: "INVALID_PAYLOAD",
        message: "Expected a valid telemetry batch.",
      },
      400,
    );
  }

  const nowS = Math.floor(Date.now() / 1000);
  const { ingestedCount, acceptedSamples } = await ingestTelemetry(
    c.env.DB,
    auth,
    samples,
    nowS,
  );
  if (acceptedSamples.length > 0) {
    if (bypassAuth) {
      await clearScopedAlertCooldowns(
        c.env.DB,
        auth,
        bypassAuth.ownerUserId,
        "telemetry",
      );
    }
    const followUp = Promise.allSettled([
      notifyFridgeRoom(c.env, auth, {
        type: "telemetry",
        samples: acceptedSamples.slice(-100),
        last_seen_s: nowS,
      }),
      bypassAuth
        ? Promise.all([
            maybeSendTelemetryAlerts(c.env, auth, acceptedSamples, nowS),
            personalTelemetryAlerts(c.env, auth, acceptedSamples, nowS),
          ])
        : flushFridgeAlerts(c.env, auth, nowS),
    ]);
    if (c.env.APP_ENV === "development") await followUp;
    else c.executionCtx.waitUntil(followUp);
  }
  return c.json({ success: true, ingested_count: ingestedCount });
});

gatewayRoutes.all("/status", async (c) => {
  const auth = await requireGatewayFridge(c);
  if (auth instanceof Response) return auth;

  const receivedS = Math.floor(Date.now() / 1000);
  const body = await parseJsonBody(c);
  const report = parseStatus(body, receivedS);
  if (!report) {
    return c.json<ApiErrorEnvelope>(
      {
        error: "INVALID_PAYLOAD",
        message: "Expected a valid node status report.",
      },
      400,
    );
  }

  const { updatedCount, status } = await ingestStatus(
    c.env.DB,
    auth,
    report,
    receivedS,
  );
  if (updatedCount > 0 && status) {
    await notifyFridgeRoom(c.env, auth, {
      type: "status",
      status,
    });
  }
  return c.json({ success: true, updated_count: updatedCount });
});

gatewayRoutes.all("/door_events", async (c) => {
  const auth = await requireGatewayFridge(c);
  if (auth instanceof Response) return auth;

  const bypassAuth = await authorizeCooldownBypass(c, auth);
  if (bypassAuth instanceof Response) return bypassAuth;

  const body = await parseJsonBody(c);
  const events = parseDoorEvents(body);
  if (!events) {
    return c.json<ApiErrorEnvelope>(
      {
        error: "INVALID_PAYLOAD",
        message: "Expected a valid door event batch.",
      },
      400,
    );
  }

  const nowS = Math.floor(Date.now() / 1000);
  const { ingestedCount, acceptedEvents } = await ingestDoorEvents(
    c.env.DB,
    auth,
    events,
    nowS,
  );
  if (acceptedEvents.length > 0) {
    if (bypassAuth) {
      await clearScopedAlertCooldowns(
        c.env.DB,
        auth,
        bypassAuth.ownerUserId,
        "door",
      );
    }
    const followUp = Promise.allSettled([
      notifyFridgeRoom(c.env, auth, {
        type: "door_events",
        events: acceptedEvents,
      }),
      bypassAuth
        ? Promise.all([
            maybeSendDoorSafetyAlerts(c.env, auth, acceptedEvents, nowS),
            personalDoorAlerts(c.env, auth, acceptedEvents, nowS),
          ])
        : flushFridgeAlerts(c.env, auth, nowS),
    ]);
    if (c.env.APP_ENV === "development") await followUp;
    else c.executionCtx.waitUntil(followUp);
  }
  return c.json({ success: true, ingested_count: ingestedCount });
});
