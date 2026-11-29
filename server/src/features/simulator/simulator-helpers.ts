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

export const DOOR_FAULT_STATUSES = new Set<string>([
  "OBSTRUCTION_ERROR",
  "TIMEOUT_ERROR",
  "FAULT_LOCKOUT",
  "CONTRADICTION_ERROR",
]);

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

export interface TelemetrySamplePayload {
  node_id: string;
  timestamp_s: number;
  temp_celsius: number | null;
  voc_index: number | null;
  light_ldr: number | null;
}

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

export function dateOffsetIso(daysOffset: number): string {
  return new Date(Date.now() + daysOffset * 86_400_000 + 7 * 3600_000)
    .toISOString()
    .slice(0, 10);
}

export function defaultExpiryDate(): string {
  return dateOffsetIso(3);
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

/** 4 samples spanning 15 minutes (300s step <= 360s) to satisfy sustained LINE alert window. */
export function buildSustainedTelemetryBatch(
  nodeId: string,
  temp: number | null,
  voc: number | null,
  light: number | null,
  nowS: number,
): TelemetrySamplePayload[] {
  return [900, 600, 300, 0].map((backS) => ({
    node_id: nodeId,
    timestamp_s: Math.max(0, nowS - backS),
    temp_celsius: temp,
    voc_index: voc,
    light_ldr: light,
  }));
}

/** Smooth telemetry curve over the last `count * 300s` for rich chart demos. */
export function buildHourlyTelemetryCurve(
  nodeId: string,
  temp: number | null,
  voc: number | null,
  light: number | null,
  nowS: number,
  count = 12,
): TelemetrySamplePayload[] {
  const samples: TelemetrySamplePayload[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const wave = i === 0 ? 0 : Math.sin(i * 0.85);
    samples.push({
      node_id: nodeId,
      timestamp_s: Math.max(0, nowS - i * 300),
      temp_celsius:
        temp === null ? null : Number((temp + wave * 0.4).toFixed(1)),
      voc_index: voc === null ? null : Math.max(0, Math.round(voc + wave * 12)),
      light_ldr: light === null ? null : Math.max(0, Math.round(light)),
    });
  }
  return samples;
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

export function sampleSustainedTelemetryJson(): string {
  const nowS = Math.floor(Date.now() / 1000);
  return JSON.stringify(
    { samples: buildSustainedTelemetryBatch("F0", 10.8, 320, 20, nowS) },
    null,
    2,
  );
}

export function formatResponseBody(responseText: string): string {
  try {
    return JSON.stringify(JSON.parse(responseText), null, 2);
  } catch {
    return responseText;
  }
}
