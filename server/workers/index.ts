import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { processAlertJobs } from "./lib/alert-jobs";
import { dispatchLineOutbox, runDailyCronTasks } from "./lib/line";
import { OperationConflictError } from "./lib/operations";
import {
  dispatchPersonalOutbox,
  queueMorningDigests,
} from "./lib/personal-notifications";
import { authRoutes } from "./routes/auth";
import { docsRoutes } from "./routes/docs";
import { fridgesRoutes } from "./routes/fridges";
import { gatewayRoutes } from "./routes/gateway";
import { inventoryRoutes } from "./routes/inventory";
import { lineRoutes } from "./routes/line";
import { monitoringRoutes } from "./routes/monitoring";
import type { ApiErrorEnvelope, AppBindings } from "./types";

export { FridgeRoom } from "./durable-objects/fridge-room";

export const app = new Hono<{ Bindings: AppBindings }>();

app.route("/api", docsRoutes);
app.route("/api", authRoutes);
app.route("/api", fridgesRoutes);
app.route("/api", inventoryRoutes);
app.route("/api", monitoringRoutes);
app.route("/api", gatewayRoutes);
app.route("/api", lineRoutes);

app.all("/api/*", (c) => {
  return c.json<ApiErrorEnvelope>(
    { error: "NOT_FOUND", message: "Unknown API route." },
    404,
  );
});

app.onError((_err, c) => {
  if (
    _err instanceof HTTPException &&
    (_err.status === 413 || _err.status === 400)
  )
    return c.json(
      {
        error: _err.status === 413 ? "PAYLOAD_TOO_LARGE" : "INVALID_PAYLOAD",
        message: _err.message,
      },
      _err.status,
    );
  if (_err instanceof OperationConflictError)
    return c.json({ error: "CONFLICT", message: _err.message }, 409);
  if (_err.message.includes("PHOTO_RETIRED"))
    return c.json(
      {
        error: "CONFLICT",
        message: "This photo has expired. Upload a new image.",
      },
      409,
    );
  return c.json<ApiErrorEnvelope>(
    { error: "INTERNAL_ERROR", message: "The request could not be completed." },
    500,
  );
});

export default {
  fetch: app.fetch,
  scheduled(controller, env, ctx) {
    ctx.waitUntil(
      controller.cron === "*/5 * * * *" || controller.cron === "* * * * *"
        ? (async () => {
            const nowS = Math.floor(controller.scheduledTime / 1000);
            const results = await Promise.allSettled([
              queueMorningDigests(env, nowS),
              processAlertJobs(env, nowS),
              dispatchLineOutbox(env, nowS),
              dispatchPersonalOutbox(env, nowS),
            ]);
            const failed = results.filter(
              (result) => result.status === "rejected",
            ).length;
            if (failed) console.warn("LINE scheduled tasks failed", { failed });
          })()
        : runDailyCronTasks(env, Math.floor(controller.scheduledTime / 1000)),
    );
  },
} satisfies ExportedHandler<AppBindings>;
