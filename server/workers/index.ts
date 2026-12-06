import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { processAlertJobs } from "./lib/alert-jobs";
import { dispatchLineOutbox, runDailyCronTasks } from "./lib/line";
import { OperationConflictError } from "./lib/operations";
import { logError, logWarn } from "./lib/logger";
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

const GATEWAY_PASSTHROUGH_PATHS = new Set([
  "/api/telemetry",
  "/api/status",
  "/api/door_events",
  "/api/inventory/checkin",
  "/api/inventory/checkin/draft",
  "/api/inventory/checkout",
  "/api/inventory/checkout/draft",
]);

const MAINTENANCE_HTML = `<!doctype html>
<html lang="th">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>FoodWarden · ปิดปรับปรุงชั่วคราว</title>
  <style>
    body{margin:0;min-height:100svh;display:grid;place-items:center;padding:24px;background:#f3f6ee;color:#182015;font:16px/1.6 system-ui,-apple-system,"Segoe UI",sans-serif}
    main{max-width:440px;width:100%;background:#fff;border:1px solid #d9e2cc;border-radius:18px;padding:28px;box-sizing:border-box;box-shadow:0 2px 10px rgba(24,32,21,.06)}
    h1{margin:0 0 10px;font-size:1.25rem;line-height:1.35}
    p{margin:0 0 10px;color:#4e5b47}
    p:last-child{margin-bottom:0;font-size:.9rem}
  </style>
</head>
<body>
  <main>
    <h1>FoodWarden ปิดปรับปรุงชั่วคราว</h1>
    <p>ระบบหน้าเว็บกำลังอัปเดตฐานข้อมูลและจะกลับมาเปิดใช้งานได้ตามปกติหลังเวลา 07:00 น. (อุปกรณ์เซนเซอร์ยังบันทึกข้อมูลต่อเนื่อง)</p>
    <p>Temporarily closed for database maintenance. Expected back after 07:00 (UTC+7).</p>
  </main>
</body>
</html>`;

app.use("*", async (c, next) => {
  if (c.env.MAINTENANCE_MODE?.trim() !== "1") return next();
  const pathname = new URL(c.req.url).pathname;
  if (GATEWAY_PASSTHROUGH_PATHS.has(pathname)) return next();

  c.header("Cache-Control", "no-store");
  c.header("Retry-After", "3600");
  if (pathname.startsWith("/api/")) {
    return c.json<ApiErrorEnvelope>(
      {
        error: "SERVICE_UNAVAILABLE",
        message: "FoodWarden is temporarily closed for maintenance.",
      },
      503,
    );
  }
  return c.html(MAINTENANCE_HTML, 503);
});

app.use("/api/*", async (c, next) => {
  const requestId =
    c.req.header("cf-ray")?.trim() ||
    c.req.header("x-request-id")?.trim() ||
    crypto.randomUUID();
  const startedAt = Date.now();
  await next();
  const durationMs = Date.now() - startedAt;
  if (c.res.status !== 101) {
    try {
      c.res.headers.set("X-Request-Id", requestId);
    } catch {
      /* Sub-responses may have immutable headers. */
    }
  }
  if (c.res.status >= 400 || durationMs >= 500) {
    const log = c.res.status >= 500 ? logError : logWarn;
    log("http.request", {
      request_id: requestId,
      method: c.req.method,
      path: c.req.path,
      status: c.res.status,
      duration_ms: durationMs,
    });
  }
});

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

app.all("*", (c) =>
  c.env.ASSETS ? c.env.ASSETS.fetch(c.req.raw) : c.notFound(),
);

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
  logError("worker.unhandled_error", {
    request_id:
      c.req.header("cf-ray")?.trim() ||
      c.req.header("x-request-id")?.trim() ||
      undefined,
    method: c.req.method,
    path: c.req.path,
    error: _err,
  });
  return c.json<ApiErrorEnvelope>(
    { error: "INTERNAL_ERROR", message: "The request could not be completed." },
    500,
  );
});

export default {
  fetch: app.fetch,
  scheduled(controller, env, ctx) {
    if (env.MAINTENANCE_MODE?.trim() === "1") return;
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
