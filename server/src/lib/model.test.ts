import { expect, test } from "bun:test";
import { mergeBuckets } from "@/features/devices/uptime-helpers";
import { foodGroups } from "@/features/inventory/fefo";
import { isValidIsoDate } from "@/features/inventory/food-helpers";
import { buildFavoriteShelves } from "@/features/inventory/inventory-selectors";
import { safeFriendUrl } from "@/features/line/LinePairingSteps";
import { words } from "@/i18n/words";
import {
  apiErrorMessage,
  ApiRequestError,
  isAccessError,
  isAuthError,
  isMembershipAccessError,
  readApiError,
  resetSessionExpiredCooldownForTest,
  subscribeSessionExpired,
} from "./api";
import { copyTextSafe, readStorage, writeStorage } from "./browser";
import { expiryLabel } from "./format";
import { contactState } from "./node-contact";
import {
  mergeDoorEvents,
  mergeTelemetrySamples,
  parseFridgeRoomEvent,
  readDoorEventList,
  readFood,
  readFridgeList,
  readFridgeSettings,
  readInventoryList,
  readStatusResponse,
  statusTree,
} from "./parsers";

test("expiry dates reject calendar overflow rather than displaying a different day", () => {
  for (const language of ["th", "en"] as const) {
    expect(expiryLabel("2026-02-31", language)).toBe("—");
    expect(expiryLabel("2026-02-29", language)).toBe("—");
    expect(expiryLabel("2024-02-29", language)).not.toBe("—");
  }
});

test("matching rows group by name and expiry and preserve each item", () => {
  const item = (
    id: string,
    name: string,
    expiry: string,
    image_storage_path?: string,
  ) =>
    readFood(id, {
      name_en: name,
      estimated_expiry_date: expiry,
      image_storage_path,
    });
  const groups = foodGroups([
    item("a", "Milk", "2026-12-08"),
    item("b", "milk ", "2026-12-08", "food_crops/test/b.jpg"),
    item("c", "Milk", "2026-12-01"),
    item("d", "Tea", "2026-12-08"),
  ]);
  expect(groups.map((group) => group.map((food) => food.id))).toEqual([
    ["c"],
    ["a", "b"],
    ["d"],
  ]);
  expect(groups[1]?.map((food) => food.hasPhoto)).toEqual([false, true]);
});

test("an older Thai-only item matches one unambiguous bilingual row", () => {
  const expiry = "2026-12-08";
  const legacy = readFood("legacy", {
    name_en: "นมสด",
    name_th: "นมสด",
    estimated_expiry_date: expiry,
  });
  const milk = readFood("milk", {
    name_en: "Milk",
    name_th: "นมสด",
    estimated_expiry_date: expiry,
  });
  const wholeMilk = readFood("whole", {
    name_en: "Whole milk",
    name_th: "นมสด",
    estimated_expiry_date: expiry,
  });
  expect(foodGroups([legacy, milk]).map((group) => group.length)).toEqual([2]);
  expect(
    foodGroups([legacy, milk, wholeMilk]).map((group) => group.length),
  ).toEqual([1, 1, 1]);
});

test("device state distinguishes no contact, a sleeping sensor and stale gateway", () => {
  const [gateway, fridge, door] = statusTree(null);
  expect([gateway?.id, fridge?.id, door?.id]).toEqual(["C0", "F0", "D0"]);
  if (!gateway || !fridge || !door) throw new Error("Missing nodes");
  const sensor = { ...fridge, reported: true, reportedS: 500, lastKnownS: 500 };
  const heartbeat = { gatewaySeenS: 989, receivedS: 990, nodes: [sensor] };
  expect(contactState(fridge, null, 1000)).toBe("waiting");
  expect(contactState(door, heartbeat, 1000)).toBe("notIncluded");
  expect(contactState({ ...door, reported: true }, heartbeat, 1000)).toBe(
    "unreported",
  );
  expect(contactState(sensor, heartbeat, 1000)).toBe("recent");
  expect(contactState(sensor, { ...heartbeat, receivedS: 1101 }, 1101)).toBe(
    "stale",
  );
  expect(contactState(sensor, heartbeat, 1171)).toBe("gatewayMissing");
  expect(contactState(sensor, { ...heartbeat, gatewaySeenS: 800 }, 1000)).toBe(
    "gatewayMissing",
  );
});

test("REST and WebSocket parsers decode Worker API payloads cleanly", () => {
  const fridges = readFridgeList({
    fridges: [
      {
        id: "kitchen-1",
        name: "Kitchen",
        role: "owner",
        last_seen_s: 1790000000,
        last_telemetry: {
          node_id: "F0",
          timestamp_s: 1790000000,
          temp_celsius: 3.5,
          voc_index: 90,
          light_ldr: 12,
        },
      },
    ],
  });
  expect(fridges[0]).toMatchObject({
    id: "kitchen-1",
    name: "Kitchen",
    role: "owner",
    lastSeenS: 1790000000,
  });

  const inventory = readInventoryList({
    items: [
      {
        id: "item-1",
        name_en: "Milk",
        name_th: "นมสด",
        estimated_expiry_date: "2026-12-01",
        category: "Dairy",
        image_storage_path: "/storage/food_crops/kitchen-1/item-1.jpg",
      },
    ],
  });
  expect(inventory).toHaveLength(1);
  expect(inventory[0]?.hasPhoto).toBe(true);

  const status = readStatusResponse({
    status: {
      gateway_seen_s: 2000,
      received_s: 2001,
      nodes: [{ node_id: "C0", last_seen_s: 2000, last_known_seen_s: 2000 }],
    },
  });
  expect(status?.gatewaySeenS).toBe(2000);

  const doors = readDoorEventList({
    events: [
      { node_id: "D0", timestamp_s: 2005, status: "OBSTRUCTION_ERROR" },
      { node_id: "D0", timestamp_s: 2006, status: "UNKNOWN_STATUS" },
    ],
  });
  expect(doors).toEqual([
    { nodeId: "D0", timestampS: 2005, status: "OBSTRUCTION_ERROR" },
  ]);

  const settings = readFridgeSettings({
    id: "kitchen-1",
    name: "Kitchen",
    line_target_id: null,
    gateway_token: "fw_gw_abc",
    has_gemini_api_key: true,
    members: [{ email: "owner@example.com", role: "owner", added_at_s: 100 }],
  });
  expect(settings.hasGeminiApiKey).toBe(true);
  expect(settings.members).toHaveLength(1);

  const wsTel = parseFridgeRoomEvent(
    JSON.stringify({
      type: "telemetry",
      last_seen_s: 5000,
      samples: [
        {
          node_id: "F0",
          timestamp_s: 5000,
          temp_celsius: 4.2,
          voc_index: 100,
          light_ldr: 50,
        },
      ],
    }),
  );
  expect(wsTel?.type).toBe("telemetry");

  const mergedTelemetry = mergeTelemetrySamples(
    [{ nodeId: "F0", timeS: 1000, temperature: 3, voc: 90, light: 10 }],
    [
      { nodeId: "F0", timeS: 4990, temperature: 4, voc: 95, light: 20 },
      { nodeId: "F0", timeS: 5000, temperature: 4.1, voc: 98, light: 30 },
    ],
    5000,
  );
  expect(mergedTelemetry.map((s) => s.timeS)).toEqual([4990, 5000]);

  const mergedDoors = mergeDoorEvents(
    [{ nodeId: "D0", timestampS: 100, status: "SUCCESS" }],
    [
      { nodeId: "D0", timestampS: 100, status: "SUCCESS" },
      { nodeId: "D0", timestampS: 120, status: "CLOSING" },
    ],
  );
  expect(mergedDoors.map((d) => d.timestampS)).toEqual([120, 100]);
});

test("mergeTelemetrySamples uses first-write-wins deduplication matching backend storage", () => {
  const merged = mergeTelemetrySamples(
    [{ nodeId: "F0", timeS: 1000, temperature: 3.1, voc: 90, light: 10 }],
    [
      { nodeId: "F0", timeS: 1000, temperature: 18.0, voc: 350, light: 90 },
      { nodeId: "F0", timeS: 1010, temperature: 4.0, voc: 100, light: 15 },
      { nodeId: "F0", timeS: 1010, temperature: 22.0, voc: 400, light: 99 },
    ],
    1020,
  );
  expect(merged).toEqual([
    { nodeId: "F0", timeS: 1000, temperature: 3.1, voc: 90, light: 10 },
    { nodeId: "F0", timeS: 1010, temperature: 4.0, voc: 100, light: 15 },
  ]);
});

test("readApiError and apiErrorMessage map allowlisted error codes safely without leaking raw messages", async () => {
  const response = new Response(
    JSON.stringify({
      error: "CONFLICT",
      message: "INTERNAL DB ROW DETAIL SHOULD NOT LEAK",
    }),
    { status: 409, headers: { "Content-Type": "application/json" } },
  );
  const parsed = await readApiError(response);
  expect(parsed).toBeInstanceOf(ApiRequestError);
  expect(parsed.status).toBe(409);
  expect(parsed.code).toBe("CONFLICT");
  expect(apiErrorMessage(parsed, "th")).toBe(words.th.errConflict);
  expect(apiErrorMessage(parsed, "en")).toBe(words.en.errConflict);

  const serverErr = await readApiError(
    new Response(
      JSON.stringify({
        error: "CONFLICT",
        message: "secret stack trace",
      }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    ),
  );
  expect(apiErrorMessage(serverErr, "th")).toBe(words.th.errServer);
  expect(apiErrorMessage(serverErr, "en")).toBe(words.en.errServer);

  const unknownCode = await readApiError(
    new Response(
      JSON.stringify({ error: "WEIRD_NEW_CODE", message: "raw backend text" }),
      { status: 400, headers: { "Content-Type": "application/json" } },
    ),
  );
  expect(apiErrorMessage(unknownCode, "en")).toBe(words.en.errInvalidInput);
  expect(apiErrorMessage(unknownCode, "en")).not.toContain("raw backend text");

  const weirdStatus = new ApiRequestError(418, "TEAPOT");
  expect(apiErrorMessage(weirdStatus, "en")).toBe(words.en.actionFailed);
  expect(apiErrorMessage(new ApiRequestError(422), "th")).toBe(
    words.th.errInvalidInput,
  );
  const timeoutErr = new DOMException("Timed out", "TimeoutError");
  expect(apiErrorMessage(timeoutErr, "th")).toContain("หมดเวลา");
  expect(apiErrorMessage(timeoutErr, "en")).toContain("timed out");
});

test("storage and clipboard helpers handle restricted contexts without throwing", async () => {
  const originalWindow = globalThis.window;
  (globalThis as Record<string, unknown>).window = {
    localStorage: {
      getItem() {
        throw new DOMException("Blocked", "SecurityError");
      },
      setItem() {
        throw new DOMException("Blocked", "SecurityError");
      },
    },
  };
  try {
    expect(readStorage("foodwarden_locale")).toBeNull();
    expect(writeStorage("foodwarden_locale", "en")).toBe(false);
  } finally {
    (globalThis as Record<string, unknown>).window = originalWindow;
  }
  expect(await copyTextSafe("fw-test")).toBe(false);
});

test("401 auth errors are distinct from 403/404 membership access errors and deduplicate session expiry notifications", async () => {
  resetSessionExpiredCooldownForTest();
  let expiredCalls = 0;
  const unsubscribe = subscribeSessionExpired(() => {
    expiredCalls++;
  });
  try {
    expect(isAuthError(new ApiRequestError(401))).toBe(true);
    expect(isMembershipAccessError(new ApiRequestError(401))).toBe(false);
    expect(isMembershipAccessError(new ApiRequestError(403))).toBe(true);
    expect(isMembershipAccessError(new ApiRequestError(404))).toBe(true);
    expect(isAccessError(new ApiRequestError(401))).toBe(true);

    const r1 = new Response("{}", { status: 401 });
    Object.defineProperty(r1, "url", {
      value: "https://example.test/api/fridges/k/inventory",
    });
    const r2 = new Response("{}", { status: 401 });
    Object.defineProperty(r2, "url", {
      value: "https://example.test/api/fridges/k/status",
    });
    await Promise.all([readApiError(r1), readApiError(r2)]);
    expect(expiredCalls).toBe(1);

    resetSessionExpiredCooldownForTest();
    const authRes = new Response("{}", { status: 401 });
    Object.defineProperty(authRes, "url", {
      value: "https://example.test/api/auth/get-session",
    });
    await readApiError(authRes);
    expect(expiredCalls).toBe(1);
  } finally {
    unsubscribe();
    resetSessionExpiredCooldownForTest();
  }
});

test("mergeBuckets groups 72 uptime buckets into 24 compact mobile bars cleanly", () => {
  const buckets = Array.from({ length: 72 }, (_, idx) => ({
    online: idx % 3 === 0 ? 1200 : 600,
    offline: idx % 3 === 1 ? 600 : 0,
    unknown: idx % 3 === 2 ? 600 : 0,
  }));
  const grouped = mergeBuckets(buckets, 3);
  expect(grouped).toHaveLength(24);
  expect(grouped[0]).toEqual({
    online: 2400,
    offline: 600,
    unknown: 600,
    startIndex: 0,
    bucketCount: 3,
  });
  const unmerged = mergeBuckets(buckets, 1);
  expect(unmerged).toHaveLength(72);
  expect(unmerged[0]).toEqual({
    online: 1200,
    offline: 0,
    unknown: 0,
    startIndex: 0,
    bucketCount: 1,
  });
});

test("mergeBuckets tracks exact startIndex and bucketCount for uneven final bars", () => {
  const buckets = Array.from({ length: 50 }, (_, idx) => ({
    online: idx === 49 ? 1800 : 3600,
    offline: idx === 49 ? 1800 : 0,
    unknown: 0,
  }));
  const grouped = mergeBuckets(buckets, Math.ceil(buckets.length / 24));
  expect(grouped).toHaveLength(17);
  expect(grouped[0]).toEqual({
    online: 10800,
    offline: 0,
    unknown: 0,
    startIndex: 0,
    bucketCount: 3,
  });
  expect(grouped[16]).toEqual({
    online: 5400,
    offline: 1800,
    unknown: 0,
    startIndex: 48,
    bucketCount: 2,
  });
});

test("isValidIsoDate rejects calendar overflows and malformed dates", () => {
  expect(isValidIsoDate("2026-02-30")).toBe(false);
  expect(isValidIsoDate("2026-02-29")).toBe(false);
  expect(isValidIsoDate("2026-13-01")).toBe(false);
  expect(isValidIsoDate("2026-2-5")).toBe(false);
  expect(isValidIsoDate("2024-02-29")).toBe(true);
  expect(isValidIsoDate("2026-12-04")).toBe(true);
});

test("buildFavoriteShelves obeys active filter, category, and sort", () => {
  const nowS = Math.floor(Date.parse("2026-12-04T00:00:00Z") / 1000);
  const items = [
    {
      id: "1",
      nameEn: "Old Milk",
      nameTh: "นมเก่า",
      expiry: "2026-12-01",
      category: "Dairy",
      adviceEn: "",
      adviceTh: "",
      hasPhoto: false,
    },
    {
      id: "2",
      nameEn: "Fresh Berry",
      nameTh: "เบอร์รี่",
      expiry: "2026-12-20",
      category: "Produce",
      adviceEn: "",
      adviceTh: "",
      hasPhoto: false,
    },
  ];
  const favorites = {
    categories: ["Dairy", "Produce"],
    items: [
      {
        item_key: "out-stock",
        name_en: "Butter",
        name_th: "เนย",
        category: "Dairy",
        count: 0,
      },
    ],
  };

  const expiredDairy = buildFavoriteShelves(items, favorites, nowS, {
    filter: "expired",
    category: "Dairy",
    sort: "expiry",
    language: "en",
  });
  expect(expiredDairy).toHaveLength(1);
  expect(expiredDairy[0]!.category).toBe("Dairy");
  expect(expiredDairy[0]!.entries).toHaveLength(1);
  expect(expiredDairy[0]!.entries[0]!.food?.id).toBe("1");
});

test("foodGroups and buildFavoriteShelves keep identical names in distinct categories separate", () => {
  const nowS = Math.floor(Date.parse("2026-12-06T00:00:00Z") / 1000);
  const dairyMilk = readFood("milk-dairy", {
    name_en: "Milk",
    name_th: "นม",
    category: "Dairy",
    estimated_expiry_date: "2026-12-10",
  });
  const beverageMilk = readFood("milk-beverage", {
    name_en: "Milk",
    name_th: "นม",
    category: "Beverage",
    estimated_expiry_date: "2026-12-10",
  });
  expect(
    foodGroups([dairyMilk, beverageMilk]).map((group) =>
      group.map((item) => item.id),
    ),
  ).toEqual([["milk-dairy"], ["milk-beverage"]]);

  const shelves = buildFavoriteShelves(
    [dairyMilk, beverageMilk],
    { items: [], categories: ["Beverage"] },
    nowS,
  );
  expect(shelves).toHaveLength(1);
  expect(shelves[0]!.category).toBe("Beverage");
  expect(shelves[0]!.entries[0]!.food?.id).toBe("milk-beverage");
});

test("safeFriendUrl permits only http, https, and line protocols", () => {
  expect(safeFriendUrl("https://line.me/R/ti/p/@fw")).toBe(
    "https://line.me/R/ti/p/@fw",
  );
  expect(safeFriendUrl("http://example.com/bot")).toBe(
    "http://example.com/bot",
  );
  expect(safeFriendUrl("line://ti/p/@fw")).toBe("line://ti/p/@fw");
  expect(safeFriendUrl("  https://line.me/R/ti/p/@fw  ")).toBe(
    "https://line.me/R/ti/p/@fw",
  );
  expect(safeFriendUrl("javascript:alert(1)")).toBeNull();
  expect(safeFriendUrl("data:text/html,<script>1</script>")).toBeNull();
  expect(safeFriendUrl("//evil.example/phish")).toBeNull();
  expect(safeFriendUrl("")).toBeNull();
  expect(safeFriendUrl("   ")).toBeNull();
  expect(safeFriendUrl("not a url")).toBeNull();
});
