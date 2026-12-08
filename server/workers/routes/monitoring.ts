import { Hono } from "hono";
import { listActivity } from "../lib/activity";
import {
  getLatestStatus,
  listDoorEvents,
  queryTelemetryHistory,
  queryTelemetryPage,
} from "../lib/inventory";
import { queryUptime } from "../lib/uptime";
import type { ApiErrorEnvelope, AppBindings } from "../types";
import { requireFridgeRole } from "./middleware";

export const monitoringRoutes = new Hono<{ Bindings: AppBindings }>();

monitoringRoutes.get("/fridges/:fridgeId/telemetry", async (c) => {
  const auth = await requireFridgeRole(c, "any");
  if (auth instanceof Response) return auth;

  const nowS = Math.floor(Date.now() / 1000);
  if (c.req.query("mode") === "page") {
    return c.json(
      await queryTelemetryPage(c.env.DB, auth.fridgeId, {
        range: c.req.query("range"),
        nodeId: c.req.query("node"),
        pageRaw: c.req.query("page"),
        pageSizeRaw: c.req.query("pageSize"),
        nowS,
      }),
    );
  }
  const samples = await queryTelemetryHistory(
    c.env.DB,
    auth.fridgeId,
    c.req.query("range"),
    nowS,
  );
  return c.json({ samples });
});

monitoringRoutes.get("/fridges/:fridgeId/status", async (c) => {
  const auth = await requireFridgeRole(c, "any");
  if (auth instanceof Response) return auth;

  const status = await getLatestStatus(c.env.DB, auth.fridgeId);
  return c.json({ status });
});

monitoringRoutes.get("/fridges/:fridgeId/uptime", async (c) => {
  const auth = await requireFridgeRole(c, "any");
  if (auth instanceof Response) return auth;
  const range = c.req.query("range") ?? "24h";
  if (range !== "6h" && range !== "24h" && range !== "72h")
    return c.json(
      { error: "INVALID_RANGE", message: "Choose 6h, 24h, or 72h." },
      400,
    );
  const rawEnd = c.req.query("end");
  const parsedEnd =
    rawEnd !== undefined && /^\d+$/.test(rawEnd) ? Number(rawEnd) : undefined;
  const endS =
    parsedEnd !== undefined && Number.isSafeInteger(parsedEnd) && parsedEnd > 0
      ? parsedEnd
      : undefined;
  c.header("Cache-Control", "private, no-store");
  return c.json(
    await queryUptime(
      c.env.DB,
      auth.fridgeId,
      range,
      Math.floor(Date.now() / 1000),
      endS,
    ),
  );
});

monitoringRoutes.get("/fridges/:fridgeId/activity", async (c) => {
  const auth = await requireFridgeRole(c, "any");
  if (auth instanceof Response) return auth;
  const page = await listActivity(
    c.env.DB,
    auth.fridgeId,
    c.req.query("kind") ?? "inventory",
    c.req.query("date"),
    c.req.query("before"),
  );
  if (!page) {
    return c.json<ApiErrorEnvelope>(
      { error: "INVALID_PAYLOAD", message: "Invalid activity filter." },
      400,
    );
  }
  c.header("Cache-Control", "private, no-store");
  return c.json(page);
});

monitoringRoutes.get("/fridges/:fridgeId/door_events", async (c) => {
  const auth = await requireFridgeRole(c, "any");
  if (auth instanceof Response) return auth;

  const events = await listDoorEvents(
    c.env.DB,
    auth.fridgeId,
    c.req.query("limit"),
  );
  return c.json({ events });
});
