import { applyD1Migrations, type D1Migration } from "cloudflare:test";
import { env, exports } from "cloudflare:workers";
import { beforeAll, describe, expect, it } from "vitest";
import { app } from "./index";
import type { AppBindings } from "./types";

interface TestEnv {
  DB: D1Database;
  TEST_MIGRATIONS: D1Migration[];
}

const EXPECTED_TABLES = [
  "inventory_operations",
  "camera_checkin_packs",
  "draft_operations",
  "line_pairing_codes",
  "line_webhook_attempts",
  "line_target_resets",
  "user_line_profiles",
  "user_fridge_favorites",
  "user_fridge_fav_categories",
  "user_alert_cooldowns",
  "user_line_events",
  "user_line_outbox",
  "account",
  "ai_reservations",
  "alert_cooldowns",
  "alert_jobs",
  "audit_log",
  "door_events",
  "fridge_members",
  "fridge_secrets",
  "fridges",
  "inventory",
  "inventory_activity",
  "line_alert_events",
  "line_outbox",
  "photo_gc_claims",
  "session",
  "system_status",
  "fridge_status_history",
  "telemetry_rollups",
  "telemetry_samples",
  "user",
  "verification",
];

describe("worker scaffold and D1 schema", () => {
  beforeAll(async () => {
    const testEnv = env as unknown as TestEnv;
    await applyD1Migrations(testEnv.DB, testEnv.TEST_MIGRATIONS);
  });

  it("creates all required FoodWarden and Better Auth tables in D1", async () => {
    const testEnv = env as unknown as TestEnv;
    const { results } = await testEnv.DB.prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name != 'd1_migrations' ORDER BY name ASC",
    ).all<{ name: string }>();

    const tableNames = results.map((row) => row.name);
    expect(tableNames).toEqual([...EXPECTED_TABLES].sort());
  });

  it("returns 200 ok from GET /api/health", async () => {
    const response = await exports.default.fetch("http://localhost/api/health");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, database: "ok" });
  });

  it("returns JSON 404 envelope for unknown /api/* routes", async () => {
    const response = await exports.default.fetch(
      "http://localhost/api/does-not-exist",
    );
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({
      error: "NOT_FOUND",
      message: "Unknown API route.",
    });
  });

  it("blocks UI and general API in MAINTENANCE_MODE while keeping gateway ingest routes open", async () => {
    const maintEnv: AppBindings = {
      ...(env as unknown as AppBindings),
      MAINTENANCE_MODE: "1",
    };

    const pageRes = await app.fetch(
      new Request("http://localhost/fridges"),
      maintEnv,
    );
    expect(pageRes.status).toBe(503);
    expect(pageRes.headers.get("Cache-Control")).toBe("no-store");
    expect(await pageRes.text()).toContain("FoodWarden ปิดปรับปรุงชั่วคราว");

    const apiRes = await app.fetch(
      new Request("http://localhost/api/auth/get-session"),
      maintEnv,
    );
    expect(apiRes.status).toBe(503);
    expect(await apiRes.json()).toEqual({
      error: "SERVICE_UNAVAILABLE",
      message: "FoodWarden is temporarily closed for maintenance.",
    });

    const gatewayRes = await app.fetch(
      new Request("http://localhost/api/telemetry", { method: "POST" }),
      maintEnv,
    );
    expect(gatewayRes.status).toBe(401);
  });
});
