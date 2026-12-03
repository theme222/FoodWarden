import { Hono } from "hono";
import { isValidFridgeId } from "../lib/fridges";
import {
  addManualFood,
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
