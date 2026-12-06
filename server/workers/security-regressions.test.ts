import { createSignedSessionForEmail } from "./lib/auth";
import { applyD1Migrations, type D1Migration } from "cloudflare:test";
import { env, exports } from "cloudflare:workers";
import { beforeAll, describe, it, expect, vi } from "vitest";
import {
  createFridge,
  upsertFridgeMember,
  removeFridgeMember,
} from "./lib/fridges";
import { parseMultipartJpeg } from "./lib/ai-inventory";
import { recordAudit } from "./lib/audit";
import {
  withInferenceQuota,
  InferenceQuotaError,
  OWNER_DAILY_AI_LIMIT,
  GLOBAL_DAILY_AI_LIMIT,
  FRIDGE_MINUTE_AI_LIMIT,
} from "./lib/ai-quota";
import {
  addManualFood,
  updateInventoryItem,
  deleteInventoryItem,
} from "./lib/inventory";
import { sanitizeLogFields } from "./lib/logger";
import { OperationConflictError } from "./lib/operations";
import { ingestStatus } from "./lib/status";
import {
  maybeSendDoorSafetyAlerts,
  dispatchLineOutbox,
  runDailyCronTasks,
} from "./lib/line";
import type { AppBindings } from "./types";
const bindings = env as unknown as AppBindings & {
  TEST_MIGRATIONS: D1Migration[];
};
const now = () => Math.floor(Date.now() / 1000);
async function fixture() {
  const email = crypto.randomUUID() + "@example.com";
  const fridge = await createFridge(
    bindings.DB,
    email,
    "Regression fridge",
    now(),
  );
  return { email, id: fridge.id };
}
async function item(fridgeId: string, id: string, photo: string | null = null) {
  await bindings.DB.prepare(
    `INSERT INTO inventory (id, fridge_id, name_th, name_en, category, category_th, estimated_expiry_date, check_in_timestamp_s, check_in_source, image_storage_path) VALUES (?, ?, 'old', 'old', 'Dairy', 'old', '2026-12-01', ?, 'CAMERA', ?)`,
  )
    .bind(id, fridgeId, now(), photo)
    .run();
}
describe("Deepsec regressions", () => {
  beforeAll(async () => {
    await applyD1Migrations(bindings.DB, bindings.TEST_MIGRATIONS);
  });
  it("keeps an owner under concurrent demotion/deletion and rejects a revoked actor", async () => {
    const f = await fixture();
    const second = "second-" + f.email;
    expect(
      await upsertFridgeMember(
        bindings.DB,
        f.id,
        second,
        "owner",
        now(),
        f.email,
      ),
    ).toBe("ok");
    await Promise.all([
      upsertFridgeMember(bindings.DB, f.id, f.email, "member", now(), f.email),
      removeFridgeMember(bindings.DB, f.id, second, second),
    ]);
    const owners = await bindings.DB.prepare(
      "SELECT email FROM fridge_members WHERE fridge_id = ? AND role = 'owner'",
    )
      .bind(f.id)
      .all<{ email: string }>();
    expect(owners.results).toHaveLength(1);
    const revoked = owners.results[0]!.email === f.email ? second : f.email;
    expect(
      await upsertFridgeMember(
        bindings.DB,
        f.id,
        revoked,
        "owner",
        now(),
        revoked,
      ),
    ).toBe("forbidden");
    expect(
      await removeFridgeMember(
        bindings.DB,
        f.id,
        owners.results[0]!.email,
        revoked,
      ),
    ).toBe("forbidden");
    expect(
      await upsertFridgeMember(
        bindings.DB,
        f.id,
        owners.results[0]!.email,
        "member",
        now(),
        owners.results[0]!.email,
      ),
    ).toBe("last_owner");
  });
  it("rejects total multipart overflow without trusting Content-Length, and accepts a full-sized image", async () => {
    let cancelled = false;
    let reads = 0;
    const stream = new ReadableStream<Uint8Array>({
      pull(c) {
        reads++;
        c.enqueue(new Uint8Array(3_000_000));
      },
      cancel() {
        cancelled = true;
      },
    });
    const request = new Request("https://local", {
      method: "POST",
      headers: {
        "Content-Type": "multipart/form-data; boundary=x",
        "Content-Length": "10",
      },
      body: stream,
    });
    expect(await parseMultipartJpeg(request)).toEqual({ kind: "too_large" });
    expect(cancelled).toBe(true);
    expect(reads).toBeLessThan(5);
    const jpeg = new Uint8Array(5_000_000);
    jpeg.set([255, 216, 255]);
    jpeg.set([255, 217], jpeg.length - 2);
    const form = new FormData();
    form.set("image", new Blob([jpeg], { type: "image/jpeg" }), "max.jpg");
    expect(
      (
        await parseMultipartJpeg(
          new Request("https://local", { method: "POST", body: form }),
        )
      ).kind,
    ).toBe("ok");
    const extra = new FormData();
    extra.set(
      "image",
      new Blob([new Uint8Array([255, 216, 255, 255, 217])]),
      "ok.jpg",
    );
    extra.set("unused", "a".repeat(5_100_000));
    expect(
      (
        await parseMultipartJpeg(
          new Request("https://local", { method: "POST", body: extra }),
        )
      ).kind,
    ).toBe("too_large");
  });
  it("reserves account-wide concurrent capacity atomically, releases failures, and preserves budget after fridge churn", async () => {
    const f = await fixture();
    const f2 = await createFridge(
      bindings.DB,
      f.email,
      "Another fridge",
      now(),
    );
    let release!: () => void;
    const wait = new Promise<void>((r) => {
      release = r;
    });
    let started!: () => void;
    const ready = new Promise<void>((r) => {
      started = r;
    });
    const active = withInferenceQuota(bindings, f.id, async () => {
      started();
      await wait;
      return 42;
    });
    await ready;
    await expect(
      withInferenceQuota(bindings, f2.id, async () => 0),
    ).rejects.toBeInstanceOf(InferenceQuotaError);
    release();
    expect(await active).toBe(42);
    await expect(
      withInferenceQuota(bindings, f.id, async () => {
        throw new Error("upstream");
      }),
    ).rejects.toThrow("upstream");
    expect(await withInferenceQuota(bindings, f2.id, async () => 7)).toBe(7);
    await bindings.DB.prepare("DELETE FROM fridges WHERE id = ?")
      .bind(f.id)
      .run();
    const saved = await bindings.DB.prepare(
      "SELECT COUNT(*) AS n FROM ai_reservations WHERE owner_email = ?",
    )
      .bind(f.email)
      .first<{ n: number }>();
    expect(saved!.n).toBe(3);
  });
  it("keeps shared photos until unreferenced and prevents references racing the collector", async () => {
    const f = await fixture();
    const key = `food_crops/${f.id}/shared.jpg`;
    const path = "/storage/" + key;
    await bindings.PHOTOS.put(key, new Uint8Array([255, 216, 255, 255, 217]));
    await item(f.id, "a-" + f.id, path);
    await item(f.id, "b-" + f.id, path);
    expect(
      await deleteInventoryItem(
        bindings.DB,
        bindings.PHOTOS,
        f.id,
        "a-" + f.id,
      ),
    ).toBe(true);
    await runDailyCronTasks(bindings, now() + 90_000);
    expect(await bindings.PHOTOS.head(key)).not.toBeNull();
    await deleteInventoryItem(bindings.DB, bindings.PHOTOS, f.id, "b-" + f.id);
    await runDailyCronTasks(bindings, now() + 90_000);
    expect(await bindings.PHOTOS.head(key)).toBeNull();
    await expect(item(f.id, "c-" + f.id, path)).rejects.toThrow(
      "PHOTO_RETIRED",
    );
  });
  it("preserves independent concurrent inventory patches", async () => {
    const f = await fixture();
    const id = "edit-" + f.id;
    await item(f.id, id);
    await Promise.all([
      updateInventoryItem(bindings.DB, f.id, id, { name_en: "new" }),
      updateInventoryItem(bindings.DB, f.id, id, {
        estimated_expiry_date: "2026-12-20",
      }),
    ]);
    const row = await bindings.DB.prepare(
      "SELECT name_en, estimated_expiry_date FROM inventory WHERE id = ?",
    )
      .bind(id)
      .first();
    expect(row).toEqual({
      name_en: "new",
      estimated_expiry_date: "2026-12-20",
    });
  });
  it("never regresses node history when a newer concurrent gateway report omits it", async () => {
    const f = await fixture();
    const t = now();
    await ingestStatus(
      bindings.DB,
      f.id,
      { gatewaySeenS: t - 3, nodes: [{ node_id: "F", last_seen_s: t - 10 }] },
      t,
    );
    await Promise.all([
      ingestStatus(
        bindings.DB,
        f.id,
        { gatewaySeenS: t - 2, nodes: [{ node_id: "F", last_seen_s: t - 2 }] },
        t,
      ),
      ingestStatus(
        bindings.DB,
        f.id,
        { gatewaySeenS: t - 1, nodes: [{ node_id: "F", last_seen_s: null }] },
        t,
      ),
    ]);
    const row = await bindings.DB.prepare(
      "SELECT nodes_json FROM system_status WHERE fridge_id = ?",
    )
      .bind(f.id)
      .first<{ nodes_json: string }>();
    expect(JSON.parse(row!.nodes_json)[0].last_known_seen_s).toBe(t - 2);
  });
  it("retries failed LINE delivery with the same deduplication key after cooldown acquisition", async () => {
    const f = await fixture();
    await bindings.DB.prepare(
      "UPDATE fridges SET line_target_id = 'U-test' WHERE id = ?",
    )
      .bind(f.id)
      .run();
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response("failure", { status: 503 }))
      .mockResolvedValue(new Response("{}", { status: 200 }));
    try {
      const event = {
        node_id: "D",
        timestamp_s: now(),
        status: "OBSTRUCTION_ERROR" as const,
      };
      expect(
        await maybeSendDoorSafetyAlerts(bindings, f.id, [event], now()),
      ).toBe(0);
      expect(await dispatchLineOutbox(bindings, now() + 31)).toBe(1);
      const first = new Headers(
        (fetchMock.mock.calls[0]![1] as RequestInit).headers,
      ).get("X-Line-Retry-Key");
      const second = new Headers(
        (fetchMock.mock.calls[1]![1] as RequestInit).headers,
      ).get("X-Line-Retry-Key");
      expect(first).toBeTruthy();
      expect(second).toBe(first);
      expect(
        await maybeSendDoorSafetyAlerts(bindings, f.id, [event], now() + 32),
      ).toBe(0);
    } finally {
      fetchMock.mockRestore();
    }
  });

  it("retains failed LINE jobs and never retries beyond the retry-key lifetime", async () => {
    const f = await fixture();
    await bindings.DB.prepare(
      "UPDATE fridges SET line_target_id = 'U-test' WHERE id = ?",
    )
      .bind(f.id)
      .run();
    const mock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response("bad", { status: 503 }));
    try {
      const t = now();
      await maybeSendDoorSafetyAlerts(
        bindings,
        f.id,
        [{ node_id: "D", timestamp_s: t, status: "FAULT_LOCKOUT" }],
        t,
      );
      expect(await dispatchLineOutbox(bindings, t + 23 * 3600)).toBe(0);
      expect(mock).toHaveBeenCalledTimes(1);
      const job = await bindings.DB.prepare(
        "SELECT failed FROM line_outbox WHERE fridge_id = ?",
      )
        .bind(f.id)
        .first<{ failed: number }>();
      expect(job!.failed).toBe(1);
    } finally {
      mock.mockRestore();
    }
  });
  it("bounds daily creator and global budgets even when fridges are recreated", async () => {
    const f = await fixture();
    const t = now();
    await bindings.DB.prepare(
      `WITH RECURSIVE n(x) AS (SELECT 1 UNION ALL SELECT x+1 FROM n WHERE x<?)
      INSERT INTO ai_reservations SELECT ? || x, ?, ?, ?, 0 FROM n`,
    )
      .bind(OWNER_DAILY_AI_LIMIT, f.id, f.email, f.id, t)
      .run();
    await bindings.DB.prepare("DELETE FROM fridges WHERE id = ?")
      .bind(f.id)
      .run();
    const replacement = await createFridge(
      bindings.DB,
      f.email,
      "Replacement",
      t,
    );
    const run = vi.fn(async () => 1);
    await expect(
      withInferenceQuota(bindings, replacement.id, run),
    ).rejects.toBeInstanceOf(InferenceQuotaError);
    expect(run).not.toHaveBeenCalled();
    await bindings.DB.prepare(
      `WITH RECURSIVE n(x) AS (SELECT 1 UNION ALL SELECT x+1 FROM n WHERE x<?)
      INSERT INTO ai_reservations SELECT ? || x, 'other@example.com', 'deleted', ?, 0 FROM n`,
    )
      .bind(GLOBAL_DAILY_AI_LIMIT, "global-" + f.id, t)
      .run();
    const other = await fixture();
    await expect(
      withInferenceQuota(bindings, other.id, run),
    ).rejects.toBeInstanceOf(InferenceQuotaError);
    expect(run).not.toHaveBeenCalled();
    await bindings.DB.prepare(
      "UPDATE fridge_secrets SET gemini_api_key = 'custom-key', updated_at_s = ? WHERE fridge_id = ?",
    )
      .bind(t, replacement.id)
      .run();
    expect(await withInferenceQuota(bindings, replacement.id, run)).toBe(1);
    await bindings.DB.prepare(
      `WITH RECURSIVE n(x) AS (SELECT 1 UNION ALL SELECT x+1 FROM n WHERE x<?)
      INSERT INTO ai_reservations SELECT ? || x, ?, ?, ?, 0 FROM n`,
    )
      .bind(
        FRIDGE_MINUTE_AI_LIMIT,
        "min-" + replacement.id,
        f.email,
        replacement.id,
        t,
      )
      .run();
    await expect(
      withInferenceQuota(bindings, replacement.id, run),
    ).rejects.toBeInstanceOf(InferenceQuotaError);
  });

  it("does not replay old LINE events after cooldown or retry to a disabled recipient", async () => {
    const f = await fixture();
    const t = now();
    await bindings.DB.prepare(
      "UPDATE fridges SET line_target_id = 'old-target' WHERE id = ?",
    )
      .bind(f.id)
      .run();
    const mock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response("error", { status: 503 }))
      .mockResolvedValue(new Response("{}", { status: 200 }));
    try {
      const event = {
        node_id: "D",
        timestamp_s: t,
        status: "OBSTRUCTION_ERROR" as const,
      };
      await maybeSendDoorSafetyAlerts(bindings, f.id, [event], t);
      await bindings.DB.prepare(
        "UPDATE fridges SET line_target_id = NULL WHERE id = ?",
      )
        .bind(f.id)
        .run();
      expect(await dispatchLineOutbox(bindings, t + 31)).toBe(0);
      expect(mock).toHaveBeenCalledTimes(1);
      await bindings.DB.prepare(
        "UPDATE fridges SET line_target_id = 'new-target' WHERE id = ?",
      )
        .bind(f.id)
        .run();
      expect(
        await maybeSendDoorSafetyAlerts(bindings, f.id, [event], t + 301),
      ).toBe(0);
      expect(mock).toHaveBeenCalledTimes(1);
      expect(
        await maybeSendDoorSafetyAlerts(
          bindings,
          f.id,
          [{ ...event, timestamp_s: t + 302 }],
          t + 302,
        ),
      ).toBe(1);
      expect(mock).toHaveBeenCalledTimes(2);
    } finally {
      mock.mockRestore();
    }
  });

  it("attributes app-created fridge budgets to the authenticated stable account ID", async () => {
    const identity = await createSignedSessionForEmail(
      bindings,
      "http://localhost/",
      { email: crypto.randomUUID() + "@example.com" },
    );
    const response = await exports.default.fetch(
      "http://localhost/api/fridges",
      {
        method: "POST",
        headers: {
          Cookie: identity.cookieHeader.split(";")[0]!,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ name: "Stable creator" }),
      },
    );
    expect(response.status).toBe(201);
    const { id } = (await response.json()) as { id: string };
    const row = await bindings.DB.prepare(
      "SELECT ai_budget_owner FROM fridges WHERE id = ?",
    )
      .bind(id)
      .first<{ ai_budget_owner: string }>();
    expect(row!.ai_budget_owner).toBe(identity.userId);
  });

  it("redacts tokens, emails, and inline credentials in structured logs and echoes X-Request-Id", async () => {
    const redacted = sanitizeLogFields({
      gateway_token: "fw_secret_123",
      userEmail: "alice@example.com",
      nested: {
        authorization: "Bearer eyJhbGciOiJIUzI1NiJ9.payload.sig",
        note: "Call failed for bob@example.com with Bearer tok_999 and AIzaSyD1234567890123456789012",
      },
      err: new Error("cookie=sid_abc leaked for charlie@example.com"),
      duration_ms: 42,
    });
    expect(redacted.gateway_token).toBe("[REDACTED]");
    expect(redacted.userEmail).toBe("[REDACTED_EMAIL]");
    expect(redacted.duration_ms).toBe(42);
    const serialized = JSON.stringify(redacted);
    expect(serialized).not.toContain("fw_secret_123");
    expect(serialized).not.toContain("alice@example.com");
    expect(serialized).not.toContain("bob@example.com");
    expect(serialized).not.toContain("charlie@example.com");
    expect(serialized).not.toContain("tok_999");
    expect(serialized).not.toContain("AIzaSyD1234567890123456789012");
    expect(serialized).not.toContain("sid_abc");

    const res = await exports.default.fetch("http://localhost/api/fridges", {
      headers: { "x-request-id": "req-trace-42" },
    });
    expect(res.headers.get("X-Request-Id")).toBe("req-trace-42");

    const autoRes = await exports.default.fetch("http://localhost/api/fridges");
    expect(autoRes.headers.get("X-Request-Id")).toMatch(/^[0-9a-f-]{8,}$/i);
  });

  it("rejects untrusted Origin on cookie-authenticated /api/fridges mutations", async () => {
    const identity = await createSignedSessionForEmail(
      bindings,
      "http://localhost/",
      { email: crypto.randomUUID() + "@example.com" },
    );
    const cookie = identity.cookieHeader.split(";")[0]!;

    const blocked = await exports.default.fetch(
      "http://localhost/api/fridges",
      {
        method: "POST",
        headers: {
          Cookie: cookie,
          Origin: "https://evil.example.com",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ name: "CSRF Blocked" }),
      },
    );
    expect(blocked.status).toBe(403);
    expect(await blocked.json()).toEqual({
      error: "FORBIDDEN",
      message: "Untrusted origin.",
    });

    const allowed = await exports.default.fetch(
      "http://localhost/api/fridges",
      {
        method: "POST",
        headers: {
          Cookie: cookie,
          Origin: "http://localhost",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ name: "Trusted Origin" }),
      },
    );
    expect(allowed.status).toBe(201);
  });

  it("honors LINE 429 Retry-After and stops dispatching remaining outbox rows", async () => {
    const f1 = await fixture();
    const f2 = await fixture();
    const t = now() + 5000;
    await bindings.DB.prepare(
      "UPDATE fridges SET line_target_id = 'target-1' WHERE id = ?",
    )
      .bind(f1.id)
      .run();
    await bindings.DB.prepare(
      "UPDATE fridges SET line_target_id = 'target-2' WHERE id = ?",
    )
      .bind(f2.id)
      .run();

    await maybeSendDoorSafetyAlerts(
      bindings,
      f1.id,
      [{ node_id: "D", timestamp_s: t, status: "OBSTRUCTION_ERROR" }],
      t,
      false,
    );
    await maybeSendDoorSafetyAlerts(
      bindings,
      f2.id,
      [{ node_id: "D", timestamp_s: t + 1, status: "OBSTRUCTION_ERROR" }],
      t + 1,
      false,
    );

    const mock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response("rate limited", {
        status: 429,
        headers: { "Retry-After": "120" },
      }),
    );
    try {
      expect(await dispatchLineOutbox(bindings, t + 2)).toBe(0);
      expect(mock).toHaveBeenCalledTimes(1);

      const first = await bindings.DB.prepare(
        "SELECT attempts, next_attempt_s FROM line_outbox WHERE fridge_id = ?",
      )
        .bind(f1.id)
        .first<{ attempts: number; next_attempt_s: number }>();
      const second = await bindings.DB.prepare(
        "SELECT attempts FROM line_outbox WHERE fridge_id = ?",
      )
        .bind(f2.id)
        .first<{ attempts: number }>();
      expect(first).toEqual({ attempts: 1, next_attempt_s: t + 2 + 120 });
      expect(second).toEqual({ attempts: 0 });
    } finally {
      mock.mockRestore();
    }
  });

  it("throws OperationConflictError when status ingestion CAS contention persists", async () => {
    const noopStmt = {
      bind: () => noopStmt,
      first: async () => null,
    };
    const contendedDb = {
      prepare: () => noopStmt,
      batch: async () => [{ meta: { changes: 0 } }],
    } as unknown as D1Database;
    await expect(
      ingestStatus(contendedDb, "f1", { gatewaySeenS: 100, nodes: [] }, 100),
    ).rejects.toBeInstanceOf(OperationConflictError);
  });

  it("records control-plane audit_log entries without secret leakage and retains them after fridge deletion", async () => {
    const identity = await createSignedSessionForEmail(
      bindings,
      "http://localhost/",
      { email: crypto.randomUUID() + "@example.com" },
    );
    const cookie = identity.cookieHeader.split(";")[0]!;

    const createRes = await exports.default.fetch(
      "http://localhost/api/fridges",
      {
        method: "POST",
        headers: {
          Cookie: cookie,
          Origin: "http://localhost",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ name: "Audited Fridge" }),
      },
    );
    expect(createRes.status).toBe(201);
    const { id: fridgeId } = (await createRes.json()) as { id: string };

    const secretKey = "AIzaSyAuditSecretKey1234567890";
    const putRes = await exports.default.fetch(
      `http://localhost/api/fridges/${fridgeId}/settings`,
      {
        method: "PUT",
        headers: {
          Cookie: cookie,
          Origin: "http://localhost",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ name: "Renamed", gemini_api_key: secretKey }),
      },
    );
    expect(putRes.status).toBe(200);

    const rotRes = await exports.default.fetch(
      `http://localhost/api/fridges/${fridgeId}/gateway-token/rotate`,
      {
        method: "POST",
        headers: { Cookie: cookie, Origin: "http://localhost" },
      },
    );
    expect(rotRes.status).toBe(200);
    const { gateway_token: rotatedToken } = (await rotRes.json()) as {
      gateway_token: string;
    };

    const memberEmail = `member-${crypto.randomUUID()}@example.com`;
    const addMemberRes = await exports.default.fetch(
      `http://localhost/api/fridges/${fridgeId}/members`,
      {
        method: "POST",
        headers: {
          Cookie: cookie,
          Origin: "http://localhost",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email: memberEmail, role: "member" }),
      },
    );
    expect(addMemberRes.status).toBe(201);

    const rmMemberRes = await exports.default.fetch(
      `http://localhost/api/fridges/${fridgeId}/members/${encodeURIComponent(memberEmail)}`,
      {
        method: "DELETE",
        headers: { Cookie: cookie, Origin: "http://localhost" },
      },
    );
    expect(rmMemberRes.status).toBe(200);

    const delRes = await exports.default.fetch(
      `http://localhost/api/fridges/${fridgeId}`,
      {
        method: "DELETE",
        headers: { Cookie: cookie, Origin: "http://localhost" },
      },
    );
    expect(delRes.status).toBe(200);

    const { results } = await bindings.DB.prepare(
      "SELECT action, detail_json, actor_user_id FROM audit_log WHERE fridge_id = ? ORDER BY rowid",
    )
      .bind(fridgeId)
      .all<{
        action: string;
        detail_json: string | null;
        actor_user_id: string;
      }>();
    expect(results.map((r) => r.action)).toEqual([
      "fridge_settings_updated",
      "gateway_token_rotated",
      "member_upserted",
      "member_removed",
      "fridge_deleted",
    ]);
    for (const entry of results) {
      expect(entry.actor_user_id).toBe(identity.userId);
      expect(entry.detail_json ?? "").not.toContain(secretKey);
      expect(entry.detail_json ?? "").not.toContain(rotatedToken);
    }
  });

  it("prunes >30-day expired operational rows in runDailyCronTasks while preserving recent rows", async () => {
    const f = await fixture();
    const identity = await createSignedSessionForEmail(
      bindings,
      "http://localhost/",
      { email: crypto.randomUUID() + "@example.com" },
    );
    const t = now() + 100_000;
    const staleS = t - 31 * 86_400;
    const freshS = t - 3600;

    await bindings.DB.batch([
      bindings.DB.prepare(
        "INSERT INTO line_outbox (id, fridge_id, alert_type, target_id, messages_json, created_s, next_attempt_s) VALUES (?, ?, 'test', 'tgt', '[]', ?, ?)",
      ).bind("old-lo-" + f.id, f.id, staleS, staleS),
      bindings.DB.prepare(
        "INSERT INTO line_outbox (id, fridge_id, alert_type, target_id, messages_json, created_s, next_attempt_s) VALUES (?, ?, 'test', 'tgt', '[]', ?, ?)",
      ).bind("new-lo-" + f.id, f.id, freshS, freshS),
      bindings.DB.prepare(
        "INSERT INTO user_line_outbox (id, user_id, alert_type, event_key, fridge_ids_json, target_id, messages_json, created_s, next_attempt_s, delivered_s) VALUES (?, ?, 'test', ?, '[]', 'tgt', '[]', ?, ?, ?)",
      ).bind(
        "old-ulo-" + f.id,
        identity.userId,
        "k-old-" + f.id,
        staleS,
        staleS,
        staleS,
      ),
      bindings.DB.prepare(
        "INSERT INTO user_line_outbox (id, user_id, alert_type, event_key, fridge_ids_json, target_id, messages_json, created_s, next_attempt_s) VALUES (?, ?, 'test', ?, '[]', 'tgt', '[]', ?, ?)",
      ).bind(
        "new-ulo-" + f.id,
        identity.userId,
        "k-new-" + f.id,
        freshS,
        freshS,
      ),
      bindings.DB.prepare(
        "INSERT INTO draft_operations (fridge_id, kind, operation_id, request_hash, state, created_s) VALUES (?, 'checkin', ?, 'h', 'done', ?)",
      ).bind(f.id, "old-do-" + f.id, staleS),
      bindings.DB.prepare(
        "INSERT INTO draft_operations (fridge_id, kind, operation_id, request_hash, state, created_s) VALUES (?, 'checkin', ?, 'h', 'done', ?)",
      ).bind(f.id, "new-do-" + f.id, freshS),
      bindings.DB.prepare(
        "INSERT INTO ai_reservations (id, owner_email, fridge_id, started_s, active_until_s) VALUES (?, ?, ?, ?, ?)",
      ).bind("old-ai-" + f.id, f.email, f.id, staleS, staleS + 60),
      bindings.DB.prepare(
        "INSERT INTO ai_reservations (id, owner_email, fridge_id, started_s, active_until_s) VALUES (?, ?, ?, ?, ?)",
      ).bind("new-ai-" + f.id, f.email, f.id, freshS, freshS + 60),
      bindings.DB.prepare(
        "INSERT INTO line_webhook_attempts (event_id, source_hash, created_at_s, processed) VALUES (?, 'src', ?, 1)",
      ).bind("old-wh-" + f.id, staleS),
      bindings.DB.prepare(
        "INSERT INTO line_webhook_attempts (event_id, source_hash, created_at_s, processed) VALUES (?, 'src', ?, 1)",
      ).bind("new-wh-" + f.id, freshS),
      bindings.DB.prepare(
        "INSERT INTO line_pairing_codes (code_hash, scope, user_id, session_id, fridge_id, created_at_s, expires_at_s) VALUES (?, 'user', ?, 's', NULL, ?, ?)",
      ).bind("old-pc-" + f.id, identity.userId, staleS, staleS + 600),
      bindings.DB.prepare(
        "INSERT INTO line_pairing_codes (code_hash, scope, user_id, session_id, fridge_id, created_at_s, expires_at_s) VALUES (?, 'user', ?, 's', NULL, ?, ?)",
      ).bind("new-pc-" + f.id, identity.userId, freshS, t + 600),
    ]);

    await runDailyCronTasks(bindings, t);

    const checkRow = async (sql: string, key: string) =>
      bindings.DB.prepare(sql).bind(key).first();
    expect(
      await checkRow(
        "SELECT id FROM line_outbox WHERE id = ?",
        "old-lo-" + f.id,
      ),
    ).toBeNull();
    expect(
      await checkRow(
        "SELECT id FROM line_outbox WHERE id = ?",
        "new-lo-" + f.id,
      ),
    ).not.toBeNull();
    expect(
      await checkRow(
        "SELECT id FROM user_line_outbox WHERE id = ?",
        "old-ulo-" + f.id,
      ),
    ).toBeNull();
    expect(
      await checkRow(
        "SELECT id FROM user_line_outbox WHERE id = ?",
        "new-ulo-" + f.id,
      ),
    ).not.toBeNull();
    expect(
      await checkRow(
        "SELECT operation_id FROM draft_operations WHERE operation_id = ?",
        "old-do-" + f.id,
      ),
    ).toBeNull();
    expect(
      await checkRow(
        "SELECT operation_id FROM draft_operations WHERE operation_id = ?",
        "new-do-" + f.id,
      ),
    ).not.toBeNull();
    expect(
      await checkRow(
        "SELECT id FROM ai_reservations WHERE id = ?",
        "old-ai-" + f.id,
      ),
    ).toBeNull();
    expect(
      await checkRow(
        "SELECT id FROM ai_reservations WHERE id = ?",
        "new-ai-" + f.id,
      ),
    ).not.toBeNull();
    expect(
      await checkRow(
        "SELECT event_id FROM line_webhook_attempts WHERE event_id = ?",
        "old-wh-" + f.id,
      ),
    ).toBeNull();
    expect(
      await checkRow(
        "SELECT event_id FROM line_webhook_attempts WHERE event_id = ?",
        "new-wh-" + f.id,
      ),
    ).not.toBeNull();
    expect(
      await checkRow(
        "SELECT code_hash FROM line_pairing_codes WHERE code_hash = ?",
        "old-pc-" + f.id,
      ),
    ).toBeNull();
    expect(
      await checkRow(
        "SELECT code_hash FROM line_pairing_codes WHERE code_hash = ?",
        "new-pc-" + f.id,
      ),
    ).not.toBeNull();
  });

  it("degrades recordAudit gracefully when audit_log table does not exist yet", async () => {
    const missingTableStmt = {
      bind: () => missingTableStmt,
      run: async () => {
        throw new Error("D1_ERROR: no such table: audit_log");
      },
    };
    const missingTableDb = {
      prepare: () => missingTableStmt,
    } as unknown as D1Database;

    await expect(
      recordAudit(missingTableDb, {
        fridgeId: "fridge-1",
        action: "fridge_settings_updated",
      }),
    ).resolves.toBeUndefined();

    const failingStmt = {
      bind: () => failingStmt,
      run: async () => {
        throw new Error("D1_ERROR: disk full");
      },
    };
    const failingDb = {
      prepare: () => failingStmt,
    } as unknown as D1Database;

    await expect(
      recordAudit(failingDb, {
        fridgeId: "fridge-1",
        action: "fridge_settings_updated",
      }),
    ).rejects.toThrow("D1_ERROR: disk full");
  });

  it("rethrows transient D1 failures from addManualFood instead of returning conflict", async () => {
    const emptyStmt = {
      bind: () => emptyStmt,
      first: async () => null,
      all: async () => ({ results: [] }),
      run: async () => ({ meta: { changes: 0 } }),
    };
    const failingDb = {
      prepare: () => emptyStmt,
      batch: async () => {
        throw new Error("D1_ERROR: transient failure");
      },
    } as unknown as D1Database;

    await expect(
      addManualFood(
        failingDb,
        {} as R2Bucket,
        "fridge-1",
        {
          itemId: crypto.randomUUID(),
          name: "Milk",
          expiry: "2026-12-10",
          category: "Dairy",
          photo: null,
        },
        now(),
      ),
    ).rejects.toThrow("D1_ERROR: transient failure");
  });
});
