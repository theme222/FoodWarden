import { applyD1Migrations, type D1Migration } from "cloudflare:test";
import { env, exports } from "cloudflare:workers";
import { beforeAll, describe, expect, it } from "vitest";
import { app } from "./index";
import { createSignedSessionForEmail } from "./lib/auth";
import { createFridge, upsertFridgeMember } from "./lib/fridges";
import { addManualFood, CATEGORIES } from "./lib/inventory";
import { OperationConflictError, runDraftOperation } from "./lib/operations";
import { readFavorites, setFavorite } from "./lib/personal";
import type { AppBindings } from "./types";

interface TestEnv extends AppBindings {
  TEST_MIGRATIONS: D1Migration[];
}

const bindings = env as unknown as TestEnv;
const nowS = () => Math.floor(Date.now() / 1000);

async function loginCookie(email: string): Promise<{
  cookie: string;
  userId: string;
}> {
  const { cookieHeader, userId } = await createSignedSessionForEmail(
    bindings,
    "http://localhost/",
    { email },
  );
  return { cookie: cookieHeader.split(";")[0] ?? cookieHeader, userId };
}

describe("Automated Reasoning: RBAC, Maintenance, and Concurrency", () => {
  beforeAll(async () => {
    await applyD1Migrations(bindings.DB, bindings.TEST_MIGRATIONS);
  });

  it("enforces RBAC, authentication, and CSRF Origin across all fridge-scoped routes", async () => {
    const ownerEmail = `ar-owner-${crypto.randomUUID()}@example.com`;
    const memberEmail = `ar-member-${crypto.randomUUID()}@example.com`;
    const strangerEmail = `ar-stranger-${crypto.randomUUID()}@example.com`;

    const [ownerAuth, memberAuth, strangerAuth] = await Promise.all([
      loginCookie(ownerEmail),
      loginCookie(memberEmail),
      loginCookie(strangerEmail),
    ]);

    const fridge = await createFridge(
      bindings.DB,
      ownerEmail,
      "Matrix Fridge",
      nowS(),
      ownerAuth.userId,
    );
    expect(
      await upsertFridgeMember(
        bindings.DB,
        fridge.id,
        memberEmail,
        "member",
        nowS(),
        ownerEmail,
      ),
    ).toBe("ok");

    const base = `http://localhost/api/fridges/${encodeURIComponent(fridge.id)}`;
    const missingItemId = crypto.randomUUID();
    const matrix: ReadonlyArray<{
      method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
      path: string;
      minRole: "member" | "owner";
      isWs?: boolean;
      body?: unknown;
    }> = [
      { method: "GET", path: `${base}/inventory`, minRole: "member" },
      {
        method: "POST",
        path: `${base}/inventory`,
        minRole: "member",
        body: { bad: true },
      },
      {
        method: "POST",
        path: `${base}/inventory/analyze`,
        minRole: "member",
        body: {},
      },
      {
        method: "PATCH",
        path: `${base}/inventory/${missingItemId}`,
        minRole: "member",
        body: {},
      },
      {
        method: "DELETE",
        path: `${base}/inventory/${missingItemId}`,
        minRole: "member",
      },
      {
        method: "POST",
        path: `${base}/inventory/${missingItemId}/restore`,
        minRole: "member",
      },
      {
        method: "GET",
        path: `${base}/inventory/${missingItemId}/photo`,
        minRole: "member",
      },
      { method: "GET", path: `${base}/telemetry?range=1h`, minRole: "member" },
      { method: "GET", path: `${base}/status`, minRole: "member" },
      { method: "GET", path: `${base}/uptime?range=24h`, minRole: "member" },
      { method: "GET", path: `${base}/activity`, minRole: "member" },
      { method: "GET", path: `${base}/door_events`, minRole: "member" },
      { method: "GET", path: `${base}/line`, minRole: "member" },
      { method: "GET", path: `${base}/favorites`, minRole: "member" },
      {
        method: "PUT",
        path: `${base}/favorites/categories`,
        minRole: "member",
        body: { categories: [] },
      },
      {
        method: "PUT",
        path: `${base}/favorites/${missingItemId}`,
        minRole: "member",
      },
      {
        method: "DELETE",
        path: `${base}/favorites/${"0".repeat(64)}`,
        minRole: "member",
      },
      { method: "GET", path: `${base}/ws`, minRole: "member", isWs: true },
      { method: "PATCH", path: base, minRole: "owner", body: { name: "X" } },
      { method: "DELETE", path: base, minRole: "owner" },
      { method: "GET", path: `${base}/settings`, minRole: "owner" },
      {
        method: "PUT",
        path: `${base}/settings`,
        minRole: "owner",
        body: { name: "X" },
      },
      {
        method: "POST",
        path: `${base}/gateway-token/rotate`,
        minRole: "owner",
      },
      {
        method: "POST",
        path: `${base}/members`,
        minRole: "owner",
        body: { email: memberEmail, role: "member" },
      },
      {
        method: "DELETE",
        path: `${base}/members/${encodeURIComponent(memberEmail)}`,
        minRole: "owner",
      },
      { method: "POST", path: `${base}/line/pair`, minRole: "owner" },
      { method: "DELETE", path: `${base}/line`, minRole: "owner" },
      { method: "POST", path: `${base}/line/test`, minRole: "owner" },
    ];

    for (const entry of matrix) {
      const baseHeaders: Record<string, string> = entry.isWs
        ? { Upgrade: "websocket" }
        : entry.body !== undefined
          ? { "Content-Type": "application/json" }
          : {};
      const bodyInit =
        entry.body !== undefined ? JSON.stringify(entry.body) : undefined;

      // 1. Unauthenticated -> 401
      const unauth = await exports.default.fetch(entry.path, {
        method: entry.method,
        headers: baseHeaders,
        body: bodyInit,
      });
      expect(unauth.status, `unauth ${entry.method} ${entry.path}`).toBe(401);

      // 2. Non-member -> 403
      const stranger = await exports.default.fetch(entry.path, {
        method: entry.method,
        headers: { ...baseHeaders, Cookie: strangerAuth.cookie },
        body: bodyInit,
      });
      expect(stranger.status, `stranger ${entry.method} ${entry.path}`).toBe(
        403,
      );

      // 3. Member on owner-only route -> 403
      if (entry.minRole === "owner") {
        const member = await exports.default.fetch(entry.path, {
          method: entry.method,
          headers: { ...baseHeaders, Cookie: memberAuth.cookie },
          body: bodyInit,
        });
        expect(
          member.status,
          `member on owner ${entry.method} ${entry.path}`,
        ).toBe(403);
      }

      // 4. Untrusted Origin on mutating endpoints & WS upgrades -> 403
      if (entry.method !== "GET" || entry.isWs) {
        const csrf = await exports.default.fetch(entry.path, {
          method: entry.method,
          headers: {
            ...baseHeaders,
            Cookie: ownerAuth.cookie,
            Origin: "https://evil.example",
          },
          body: bodyInit,
        });
        expect(csrf.status, `csrf ${entry.method} ${entry.path}`).toBe(403);
      }
    }
  });

  it("blocks user routes with 503 during MAINTENANCE_MODE while keeping all 7 gateway paths reachable", async () => {
    const maintenanceEnv: AppBindings = { ...bindings, MAINTENANCE_MODE: "1" };

    const userPaths = [
      "/api/fridges",
      "/api/me/line",
      "/api/health",
      "/dashboard",
    ];
    for (const path of userPaths) {
      const res = await app.fetch(
        new Request(`http://localhost${path}`),
        maintenanceEnv,
      );
      expect(res.status, `maintenance block for ${path}`).toBe(503);
    }

    const gatewayPassthrough = [
      "/api/telemetry",
      "/api/status",
      "/api/door_events",
      "/api/inventory/checkin",
      "/api/inventory/checkin/draft",
      "/api/inventory/checkout",
      "/api/inventory/checkout/draft",
    ];
    for (const path of gatewayPassthrough) {
      const res = await app.fetch(
        new Request(`http://localhost${path}`, { method: "POST" }),
        maintenanceEnv,
      );
      // Passthrough reaches gateway auth (401 without token) rather than maintenance 503.
      expect(res.status, `maintenance passthrough for ${path}`).toBe(401);
    }
  });

  it("preserves idempotency and conflict invariants under concurrent addManualFood and runDraftOperation", async () => {
    const ownerEmail = `ar-conc-${crypto.randomUUID()}@example.com`;
    const fridge = await createFridge(
      bindings.DB,
      ownerEmail,
      "Concurrency Fridge",
      nowS(),
    );

    const sameItemId = crypto.randomUUID();
    const outcomes = await Promise.all(
      Array.from({ length: 5 }, () =>
        addManualFood(
          bindings.DB,
          bindings.PHOTOS,
          fridge.id,
          {
            itemId: sameItemId,
            name: "Milk",
            expiry: "2026-12-10",
            category: "Dairy",
            photo: null,
          },
          nowS(),
        ),
      ),
    );
    expect(outcomes.filter((o) => o === "created")).toHaveLength(1);
    expect(outcomes.filter((o) => o === "duplicate")).toHaveLength(4);

    const conflictOutcome = await addManualFood(
      bindings.DB,
      bindings.PHOTOS,
      fridge.id,
      {
        itemId: sameItemId,
        name: "Different Milk",
        expiry: "2026-12-10",
        category: "Dairy",
        photo: null,
      },
      nowS(),
    );
    expect(conflictOutcome).toBe("conflict");

    const draftKey = crypto.randomUUID();
    let releaseDraft!: () => void;
    const gate = new Promise<void>((resolve) => {
      releaseDraft = resolve;
    });
    let invocations = 0;

    const firstCall = runDraftOperation(
      bindings.DB,
      fridge.id,
      "checkin",
      draftKey,
      "fp-1",
      async () => {
        invocations += 1;
        await gate;
        return Response.json({ ok: true }, { status: 200 });
      },
    );

    // Yield one microtask turn so firstCall inserts the pending receipt into D1.
    await new Promise((resolve) => setTimeout(resolve, 10));
    const concurrentCall = await runDraftOperation(
      bindings.DB,
      fridge.id,
      "checkin",
      draftKey,
      "fp-1",
      async () => {
        invocations += 1;
        return Response.json({ ok: false }, { status: 200 });
      },
    );
    expect(concurrentCall.status).toBe(409);

    releaseDraft();
    const settled = await firstCall;
    expect(settled.status).toBe(200);
    expect(invocations).toBe(1);

    const replayed = await runDraftOperation(
      bindings.DB,
      fridge.id,
      "checkin",
      draftKey,
      "fp-1",
      async () => {
        invocations += 1;
        return Response.json({ ok: false }, { status: 200 });
      },
    );
    expect(replayed.status).toBe(200);
    expect(invocations).toBe(1);

    await expect(
      runDraftOperation(
        bindings.DB,
        fridge.id,
        "checkin",
        draftKey,
        "fp-different",
        async () => Response.json({ ok: true }),
      ),
    ).rejects.toBeInstanceOf(OperationConflictError);
  });

  it("computes accurate deduplicated item and category counts in readFavorites", async () => {
    const email = `ar-fav-${crypto.randomUUID()}@example.com`;
    const { userId } = await loginCookie(email);
    const fridge = await createFridge(
      bindings.DB,
      email,
      "Favorites Fridge",
      nowS(),
      userId,
    );

    const milkId = crypto.randomUUID();
    await addManualFood(
      bindings.DB,
      bindings.PHOTOS,
      fridge.id,
      {
        itemId: milkId,
        name: "Milk",
        nameTh: "นม",
        nameEn: "Milk",
        expiry: "2026-12-10",
        category: "Dairy",
        photo: null,
      },
      nowS(),
    );
    await addManualFood(
      bindings.DB,
      bindings.PHOTOS,
      fridge.id,
      {
        itemId: crypto.randomUUID(),
        name: "Milk",
        nameTh: " นม ",
        nameEn: "milk",
        expiry: "2026-12-12",
        category: "Dairy",
        photo: null,
      },
      nowS(),
    );
    await addManualFood(
      bindings.DB,
      bindings.PHOTOS,
      fridge.id,
      {
        itemId: crypto.randomUUID(),
        name: "Tea",
        nameTh: "ชา",
        nameEn: "Tea",
        expiry: "2026-12-15",
        category: "Beverage",
        photo: null,
      },
      nowS(),
    );

    expect(await setFavorite(bindings.DB, userId, fridge.id, milkId)).toBe(
      true,
    );
    const result = await readFavorites(bindings.DB, userId, fridge.id);
    expect(result.items).toHaveLength(1);
    expect(result.items[0]!.count).toBe(2);
    expect(result.category_counts.Dairy).toBe(2);
    expect(result.category_counts.Beverage).toBe(1);
    for (const category of CATEGORIES) {
      if (category !== "Dairy" && category !== "Beverage") {
        expect(result.category_counts[category]).toBe(0);
      }
    }
  });
});
