import { Hono } from "hono";
import { listExistingProducts } from "../lib/ai-inventory";
import { InferenceQuotaError, withInferenceQuota } from "../lib/ai-quota";
import { isValidFridgeId } from "../lib/fridges";
import {
  addDaysToIsoDate,
  bangkokIsoDate,
  classifyCheckInImage,
  GeminiUnavailableError,
  resolveFridgeGeminiKey,
} from "../lib/gemini";
import {
  addManualFood,
  CATEGORY_TH_MAP,
  decodeManualJpegBase64,
  listInventory,
  parseInventoryPatch,
  parseManualFood,
  readInventoryPhoto,
  restoreInventoryItem,
  softDeleteInventoryItem,
  updateInventoryItem,
} from "../lib/inventory";
import { notifyFridgeRoom } from "../lib/room";
import type { ApiErrorEnvelope, AppBindings } from "../types";
import { parseJsonBody, requireFridgeRole } from "./middleware";

export const inventoryRoutes = new Hono<{ Bindings: AppBindings }>();

inventoryRoutes.get("/fridges/:fridgeId/inventory", async (c) => {
  const auth = await requireFridgeRole(c, "any");
  if (auth instanceof Response) return auth;

  const items = await listInventory(c.env.DB, auth.fridgeId);
  return c.json({ items });
});

inventoryRoutes.post("/fridges/:fridgeId/inventory", async (c) => {
  const auth = await requireFridgeRole(c, "any");
  if (auth instanceof Response) return auth;

  const body = await parseJsonBody(c);
  const food = parseManualFood(body);
  if (!food) {
    return c.json<ApiErrorEnvelope>(
      {
        error: "INVALID_PAYLOAD",
        message: "Expected a valid manual food item.",
      },
      400,
    );
  }

  const nowS = Math.floor(Date.now() / 1000);
  const outcome = await addManualFood(
    c.env.DB,
    c.env.PHOTOS,
    auth.fridgeId,
    food,
    nowS,
  );
  if (outcome === "conflict") {
    return c.json<ApiErrorEnvelope>(
      {
        error: "CONFLICT",
        message: "Item ID already exists with different data.",
      },
      409,
    );
  }
  if (outcome === "created") {
    await notifyFridgeRoom(c.env, auth.fridgeId, {
      type: "inventory_changed",
      action: "created",
      itemId: food.itemId,
    });
  }
  return c.json({ item_id: food.itemId }, outcome === "created" ? 201 : 200);
});

inventoryRoutes.post("/fridges/:fridgeId/inventory/analyze", async (c) => {
  const auth = await requireFridgeRole(c, "any");
  if (auth instanceof Response) return auth;

  const body = await parseJsonBody(c);
  const jpegBase64 =
    body && typeof body === "object" && !Array.isArray(body)
      ? (body as Record<string, unknown>).jpeg_base64
      : undefined;
  const bytes = decodeManualJpegBase64(jpegBase64);
  if (!bytes) {
    return c.json<ApiErrorEnvelope>(
      {
        error: "INVALID_PAYLOAD",
        message: "Expected a valid JPEG image in jpeg_base64.",
      },
      400,
    );
  }

  const apiKey = await resolveFridgeGeminiKey(c.env.DB, auth.fridgeId, c.env);
  if (!apiKey) {
    return c.json<ApiErrorEnvelope>(
      {
        error: "SERVICE_UNAVAILABLE",
        message: "Gemini API key is not configured for this fridge.",
      },
      503,
    );
  }

  const nowS = Math.floor(Date.now() / 1000);
  let result;
  try {
    const products = await listExistingProducts(c.env.DB, auth.fridgeId);
    result = await withInferenceQuota(c.env, auth.fridgeId, () =>
      classifyCheckInImage(c.env, apiKey, bytes, nowS, undefined, products),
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
    confidence: result.confidence,
    unit_count: result.unit_count,
  });
});

inventoryRoutes.patch("/fridges/:fridgeId/inventory/:itemId", async (c) => {
  const auth = await requireFridgeRole(c, "any");
  if (auth instanceof Response) return auth;

  const itemId = c.req.param("itemId") ?? "";
  if (!isValidFridgeId(itemId)) {
    return c.json<ApiErrorEnvelope>(
      { error: "NOT_FOUND", message: "Item not found." },
      404,
    );
  }

  const body = await parseJsonBody(c);
  const patch = parseInventoryPatch(body);
  if (!patch) {
    return c.json<ApiErrorEnvelope>(
      {
        error: "INVALID_PAYLOAD",
        message: "Expected valid item update fields.",
      },
      400,
    );
  }

  const updated = await updateInventoryItem(
    c.env.DB,
    auth.fridgeId,
    itemId,
    patch,
  );
  if (!updated) {
    return c.json<ApiErrorEnvelope>(
      { error: "NOT_FOUND", message: "Item not found." },
      404,
    );
  }

  await notifyFridgeRoom(c.env, auth.fridgeId, {
    type: "inventory_changed",
    action: "updated",
    itemId,
  });
  return c.json({ ok: true, item_id: itemId });
});

inventoryRoutes.delete("/fridges/:fridgeId/inventory/:itemId", async (c) => {
  const auth = await requireFridgeRole(c, "any");
  if (auth instanceof Response) return auth;

  const itemId = c.req.param("itemId") ?? "";
  if (!isValidFridgeId(itemId)) {
    return c.json<ApiErrorEnvelope>(
      { error: "NOT_FOUND", message: "Item not found." },
      404,
    );
  }

  const deleted = await softDeleteInventoryItem(
    c.env.DB,
    auth.fridgeId,
    itemId,
    "WEB_MANUAL",
  );
  if (!deleted) {
    return c.json<ApiErrorEnvelope>(
      { error: "NOT_FOUND", message: "Item not found." },
      404,
    );
  }

  await notifyFridgeRoom(c.env, auth.fridgeId, {
    type: "inventory_changed",
    action: "deleted",
    itemId,
  });
  return c.json({ ok: true, item_id: itemId, deleted: true });
});

inventoryRoutes.post(
  "/fridges/:fridgeId/inventory/:itemId/restore",
  async (c) => {
    const auth = await requireFridgeRole(c, "any");
    if (auth instanceof Response) return auth;

    const itemId = c.req.param("itemId") ?? "";
    if (!isValidFridgeId(itemId)) {
      return c.json<ApiErrorEnvelope>(
        { error: "NOT_FOUND", message: "Item not found." },
        404,
      );
    }

    const restored = await restoreInventoryItem(
      c.env.DB,
      auth.fridgeId,
      itemId,
    );
    if (!restored) {
      return c.json<ApiErrorEnvelope>(
        { error: "NOT_FOUND", message: "Item not found." },
        404,
      );
    }

    await notifyFridgeRoom(c.env, auth.fridgeId, {
      type: "inventory_changed",
      action: "created",
      itemId,
    });
    return c.json({ ok: true, item_id: itemId, restored: true });
  },
);

inventoryRoutes.get("/fridges/:fridgeId/inventory/:itemId/photo", async (c) => {
  const auth = await requireFridgeRole(c, "any");
  if (auth instanceof Response) return auth;

  const itemId = c.req.param("itemId") ?? "";
  if (!isValidFridgeId(itemId)) {
    return c.json<ApiErrorEnvelope>(
      { error: "PHOTO_NOT_FOUND", message: "Photo not found." },
      404,
    );
  }

  const object = await readInventoryPhoto(
    c.env.DB,
    c.env.PHOTOS,
    auth.fridgeId,
    itemId,
  );
  if (!object) {
    return c.json<ApiErrorEnvelope>(
      { error: "PHOTO_NOT_FOUND", message: "Photo not found." },
      404,
    );
  }

  const headers = new Headers();
  headers.set("Content-Type", "image/jpeg");
  headers.set("Cache-Control", "private, no-store");
  headers.set("X-Content-Type-Options", "nosniff");
  return new Response(object.body, { status: 200, headers });
});
