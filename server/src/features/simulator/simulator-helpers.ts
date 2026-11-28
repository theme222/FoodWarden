import { categories } from "@/i18n/words";

export const STORAGE_KEY = "foodwarden_gateway_sim";

export const DOOR_STATUSES = [
  "OBSTRUCTION_ERROR",
  "TIMEOUT_ERROR",
  "FAULT_LOCKOUT",
  "CONTRADICTION_ERROR",
  "SUCCESS",
  "CLOSING",
  "ABORTED",
] as const;

export const RAW_ENDPOINTS = [
  "/api/telemetry",
  "/api/door_events",
  "/api/status",
  "/api/inventory/checkin",
  "/api/inventory/checkout",
] as const;

export type RawEndpoint = (typeof RAW_ENDPOINTS)[number];

export type NodeStatusMode =
  "now" | "5m_ago" | "10m_ago" | "2h_ago" | "null" | "custom";

export function initialSimEnabled(): boolean {
  if (typeof window !== "undefined") {
    const params = new URLSearchParams(window.location.search);
    if (params.get("sim") === "1") return true;
  }
  try {
    return localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function defaultExpiryDate(): string {
  return new Date(Date.now() + 3 * 86_400_000 + 7 * 3600_000)
    .toISOString()
    .slice(0, 10);
}

export function parseOptionalNumber(raw: string): number | null | "invalid" {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : "invalid";
}

export function resolveTimestampS(
  raw: string,
  fallbackNowS: number,
): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return fallbackNowS;
  const value = Number(trimmed);
  return Number.isSafeInteger(value) && value >= 0 ? value : null;
}

export function resolveNodeLastSeen(
  mode: NodeStatusMode,
  customOffsetRaw: string,
  nowS: number,
): number | null | "invalid" {
  switch (mode) {
    case "now":
      return nowS;
    case "5m_ago":
      return Math.max(0, nowS - 300);
    case "10m_ago":
      return Math.max(0, nowS - 600);
    case "2h_ago":
      return Math.max(0, nowS - 7200);
    case "null":
      return null;
    case "custom": {
      const offset = parseOptionalNumber(customOffsetRaw);
      if (offset === null || offset === "invalid") return "invalid";
      return Math.max(0, Math.round(nowS + offset));
    }
  }
}

export function sampleRawPayload(
  endpoint: RawEndpoint,
  fridgeId: string,
): string {
  const nowS = Math.floor(Date.now() / 1000);
  switch (endpoint) {
    case "/api/telemetry":
      return JSON.stringify(
        {
          samples: [
            {
              node_id: "F0",
              timestamp_s: nowS,
              temp_celsius: 10.5,
              voc_index: 310,
              light_ldr: 35,
            },
          ],
        },
        null,
        2,
      );
    case "/api/door_events":
      return JSON.stringify(
        {
          events: [
            {
              node_id: "D0",
              timestamp_s: nowS,
              status: "OBSTRUCTION_ERROR",
            },
          ],
        },
        null,
        2,
      );
    case "/api/status":
      return JSON.stringify(
        {
          nodes: [
            { node_id: "C0", last_seen_s: nowS },
            { node_id: "F0", last_seen_s: nowS },
            { node_id: "D0", last_seen_s: nowS },
          ],
        },
        null,
        2,
      );
    case "/api/inventory/checkin":
      return JSON.stringify(
        {
          name_th: "นมสดพาสเจอร์ไรส์",
          name_en: "Pasteurized Milk",
          category: "Dairy",
          category_th: categories.Dairy,
          estimated_shelf_life_days: 3,
          estimated_expiry_date: defaultExpiryDate(),
          storage_recommendation_th: "แช่ช่องเย็น 2-4°C",
          storage_recommendation_en: "Keep refrigerated at 2-4°C",
          image_storage_path: `/storage/food_crops/${fridgeId}/sim_${crypto.randomUUID()}.jpg`,
          confidence: 0.96,
        },
        null,
        2,
      );
    case "/api/inventory/checkout":
      return JSON.stringify({ item_id: "item_replace_me" }, null, 2);
  }
}

export function formatResponseBody(responseText: string): string {
  try {
    return JSON.stringify(JSON.parse(responseText), null, 2);
  } catch {
    return responseText;
  }
}
