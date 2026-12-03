import { commitInventoryOperation } from "./operations";
import { sha256Hex } from "./gateway";
import {
  buildFoodPhotoKey,
  inventoryPhotoKey,
  retireUnreferencedPhoto,
  isValidJpegBytes,
  MAX_MANUAL_JPEG_BYTES,
  putImmutablePhoto,
  toStoragePath,
} from "./storage";

export const CATEGORIES = [
  "Dairy",
  "Produce",
  "Meat",
  "Seafood",
  "Beverage",
  "Condiments",
  "Leftovers",
  "Bakery",
  "Snacks",
  "Other",
] as const;

export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_TH_MAP: Record<Category, string> = {
  Dairy: "นมและผลิตภัณฑ์นม",
  Produce: "ผักและผลไม้",
  Meat: "เนื้อสัตว์",
  Seafood: "อาหารทะเล",
  Beverage: "เครื่องดื่ม",
  Condiments: "เครื่องปรุงและซอส",
  Leftovers: "อาหารปรุงสุก / ของเหลือ",
  Bakery: "เบเกอรี่และขนมปัง",
  Snacks: "ขนมขบเคี้ยว",
  Other: "อื่นๆ",
};

const MAX_BASE64_CHARS = 4 * Math.ceil(MAX_MANUAL_JPEG_BYTES / 3);
const UUID_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export interface ManualFoodInput {
  itemId: string;
  name: string;
  expiry: string;
  category: Category;
  photo: Uint8Array | null;
  nameTh?: string;
  nameEn?: string;
  storageTh?: string;
  storageEn?: string;
}

export interface InventoryItemRow {
  id: string;
  name_th: string;
  name_en: string;
  category: string;
  category_th: string;
  estimated_expiry_date: string;
  storage_recommendation_th: string;
  storage_recommendation_en: string;
  check_in_timestamp_s: number;
  image_storage_path: string | null;
  confidence: number;
  check_in_source: "CAMERA" | "WEB_MANUAL";
}

export interface InventoryItemPatch {
  name_th?: string;
  name_en?: string;
  estimated_expiry_date?: string;
  category?: Category;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isCategory(value: unknown): value is Category {
  return CATEGORIES.some((category) => category === value);
}

export function isCalendarDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return false;
  const date = new Date(`${value}T00:00:00Z`);
  return (
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

export function decodeManualJpegBase64(value: unknown): Uint8Array | null {
  if (typeof value !== "string" || value.length > MAX_BASE64_CHARS) {
    return null;
  }
  const decoded = Buffer.from(value, "base64");
  if (decoded.toString("base64") !== value) {
    return null;
  }
  const bytes = new Uint8Array(decoded);
  return isValidJpegBytes(bytes, MAX_MANUAL_JPEG_BYTES) ? bytes : null;
}

function optionalTrimmedText(
  value: unknown,
  maxLen: number,
): string | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed && trimmed.length <= maxLen ? trimmed : undefined;
}

export function parseManualFood(body: unknown): ManualFoodInput | null {
  if (!isRecord(body)) return null;
  const {
    item_id,
    name,
    estimated_expiry_date,
    category,
    jpeg_base64,
    name_th,
    name_en,
    storage_recommendation_th,
    storage_recommendation_en,
  } = body;
  if (
    typeof item_id !== "string" ||
    !UUID_V4.test(item_id) ||
    typeof name !== "string" ||
    !name.trim() ||
    name.trim().length > 100 ||
    !isCalendarDate(estimated_expiry_date) ||
    !isCategory(category)
  ) {
    return null;
  }

  let photo: Uint8Array | null = null;
  if (jpeg_base64 !== undefined && jpeg_base64 !== null) {
    photo = decodeManualJpegBase64(jpeg_base64);
    if (!photo) return null;
  }

  const nameTh = optionalTrimmedText(name_th, 100);
  const nameEn = optionalTrimmedText(name_en, 100);
  const storageTh = optionalTrimmedText(storage_recommendation_th, 300);
  const storageEn = optionalTrimmedText(storage_recommendation_en, 300);

  return {
    itemId: item_id,
    name: name.trim(),
    expiry: estimated_expiry_date,
    category,
    photo,
    ...(nameTh !== undefined ? { nameTh } : {}),
    ...(nameEn !== undefined ? { nameEn } : {}),
    ...(storageTh !== undefined ? { storageTh } : {}),
    ...(storageEn !== undefined ? { storageEn } : {}),
  };
}

export function parseInventoryPatch(body: unknown): InventoryItemPatch | null {
  if (!isRecord(body)) return null;
  const patch: InventoryItemPatch = {};

  if (body.name_th !== undefined) {
    if (
      typeof body.name_th !== "string" ||
      !body.name_th.trim() ||
      body.name_th.trim().length > 100
    ) {
      return null;
    }
    patch.name_th = body.name_th.trim();
  }
  if (body.name_en !== undefined) {
    if (
      typeof body.name_en !== "string" ||
      !body.name_en.trim() ||
      body.name_en.trim().length > 100
    ) {
      return null;
    }
    patch.name_en = body.name_en.trim();
  }
  if (body.estimated_expiry_date !== undefined) {
    if (!isCalendarDate(body.estimated_expiry_date)) return null;
    patch.estimated_expiry_date = body.estimated_expiry_date;
  }
  if (body.category !== undefined) {
    if (!isCategory(body.category)) return null;
    patch.category = body.category;
  }

  return Object.keys(patch).length > 0 ? patch : null;
}

export async function listInventory(
  db: D1Database,
  fridgeId: string,
): Promise<InventoryItemRow[]> {
  const { results } = await db
    .prepare(
      `SELECT id, name_th, name_en, category, category_th, estimated_expiry_date,
              storage_recommendation_th, storage_recommendation_en, check_in_timestamp_s,
              image_storage_path, confidence, check_in_source
       FROM inventory
       WHERE fridge_id = ? AND deleted_at_s IS NULL
       ORDER BY estimated_expiry_date ASC, check_in_timestamp_s ASC`,
    )
    .bind(fridgeId)
    .all<InventoryItemRow>();
  return results;
}

export async function addManualFood(
  db: D1Database,
  photos: R2Bucket,
  fridgeId: string,
  food: ManualFoodInput,
  nowS: number,
): Promise<"created" | "duplicate" | "conflict"> {
  const [{ fingerprint, photoHash }, existing] = await Promise.all([
    (async () => {
      const photoHash = food.photo ? await sha256Hex(food.photo) : null;
      const hasExtraFields =
        food.nameTh !== undefined ||
        food.nameEn !== undefined ||
        food.storageTh !== undefined ||
        food.storageEn !== undefined;
      const fingerprint = await sha256Hex(
        JSON.stringify(
          hasExtraFields
            ? [
                food.name,
                food.expiry,
                food.category,
                photoHash,
                food.nameTh ?? null,
                food.nameEn ?? null,
                food.storageTh ?? null,
                food.storageEn ?? null,
              ]
            : [food.name, food.expiry, food.category, photoHash],
        ),
      );
      return { fingerprint, photoHash };
    })(),
    db
      .prepare(
        "SELECT fridge_id, request_hash AS manual_request_hash FROM inventory_operations WHERE kind='manual' AND operation_id = ?",
      )
      .bind(food.itemId)
      .first<{ fridge_id: string; manual_request_hash: string | null }>(),
  ]);

  if (existing) {
    if (
      existing.fridge_id === fridgeId &&
      existing.manual_request_hash === fingerprint
    ) {
      return "duplicate";
    }
    return "conflict";
  }

  const photoKey = photoHash
    ? buildFoodPhotoKey(fridgeId, food.itemId, photoHash)
    : null;
  if (photoKey && food.photo) {
    await putImmutablePhoto(photos, photoKey, food.photo);
  }

  const matches = await db
    .prepare(
      `SELECT name_th, name_en
       FROM inventory
       WHERE fridge_id = ? AND deleted_at_s IS NULL AND (name_th = ? OR name_en = ?)
       LIMIT 20`,
    )
    .bind(fridgeId, food.name, food.name)
    .all<{ name_th: string; name_en: string }>();

  const bilingualNames = new Map<
    string,
    { name_th: string; name_en: string }
  >();
  for (const row of matches.results) {
    if (row.name_th && row.name_en && row.name_th !== row.name_en) {
      bilingualNames.set(JSON.stringify([row.name_th, row.name_en]), row);
    }
  }
  const uniqueName =
    bilingualNames.size === 1
      ? bilingualNames.values().next().value
      : undefined;
  const hasExplicitBilingual =
    food.nameTh !== undefined || food.nameEn !== undefined;
  const resolvedNames = hasExplicitBilingual
    ? {
        name_th: food.nameTh ?? food.name,
        name_en: food.nameEn ?? food.name,
      }
    : (uniqueName ?? {
        name_th: food.name,
        name_en: food.name,
      });

  try {
    const outcome = await commitInventoryOperation(
      db,
      fridgeId,
      "manual",
      food.itemId,
      fingerprint,
      {
        id: food.itemId,
        name_th: resolvedNames.name_th,
        name_en: resolvedNames.name_en,
        category: food.category,
        category_th: CATEGORY_TH_MAP[food.category],
        estimated_expiry_date: food.expiry,
        storage_recommendation_th: food.storageTh ?? "",
        storage_recommendation_en: food.storageEn ?? "",
        check_in_timestamp_s: nowS,
        image_storage_path: photoKey ? toStoragePath(photoKey) : null,
        confidence: 1,
        check_in_source: "WEB_MANUAL",
      },
    );
    return outcome.created ? "created" : "duplicate";
  } catch {
    const raced = await db
      .prepare(
        "SELECT fridge_id, request_hash AS manual_request_hash FROM inventory_operations WHERE kind='manual' AND operation_id = ?",
      )
      .bind(food.itemId)
      .first<{ fridge_id: string; manual_request_hash: string | null }>();
    if (
      raced &&
      raced.fridge_id === fridgeId &&
      raced.manual_request_hash === fingerprint
    ) {
      return "duplicate";
    }
    return "conflict";
  }
}

export async function updateInventoryItem(
  db: D1Database,
  fridgeId: string,
  itemId: string,
  patch: InventoryItemPatch,
): Promise<boolean> {
  const fields: string[] = [];
  const values: string[] = [];
  for (const key of [
    "name_th",
    "name_en",
    "estimated_expiry_date",
    "category",
  ] as const) {
    if (patch[key] !== undefined) {
      fields.push(key + " = ?");
      values.push(patch[key]);
    }
  }
  if (patch.category !== undefined) {
    fields.push("category_th = ?");
    values.push(CATEGORY_TH_MAP[patch.category]);
  }
  if (!fields.length)
    return Boolean(
      await db
        .prepare(
          "SELECT 1 FROM inventory WHERE id = ? AND fridge_id = ? AND deleted_at_s IS NULL",
        )
        .bind(itemId, fridgeId)
        .first(),
    );
  const result = await db
    .prepare(
      "UPDATE inventory SET " +
        fields.join(", ") +
        " WHERE id = ? AND fridge_id = ? AND deleted_at_s IS NULL",
    )
    .bind(...values, itemId, fridgeId)
    .run();
  return (result.meta.changes ?? 0) > 0;
}

export async function softDeleteInventoryItem(
  db: D1Database,
  fridgeId: string,
  itemId: string,
  source: "WEB_MANUAL" | "CAMERA" = "WEB_MANUAL",
): Promise<boolean> {
  const [, updated] = await db.batch([
    db
      .prepare(
        `INSERT INTO inventory_activity (fridge_id, timestamp_s, action, name_th, name_en, source)
       SELECT fridge_id, unixepoch(), 'deleted', name_th, name_en, ?
       FROM inventory WHERE id = ? AND fridge_id = ? AND deleted_at_s IS NULL`,
      )
      .bind(source, itemId, fridgeId),
    db
      .prepare(
        "UPDATE inventory SET deleted_at_s = unixepoch() WHERE id = ? AND fridge_id = ? AND deleted_at_s IS NULL",
      )
      .bind(itemId, fridgeId),
  ]);
  return (updated?.meta.changes ?? 0) > 0;
}

export async function restoreInventoryItem(
  db: D1Database,
  fridgeId: string,
  itemId: string,
): Promise<boolean> {
  const [, restored] = await db.batch([
    db
      .prepare(
        `INSERT INTO inventory_activity (fridge_id, timestamp_s, action, name_th, name_en, source)
       SELECT fridge_id, unixepoch(), 'created', name_th, name_en, 'WEB_MANUAL'
       FROM inventory WHERE id = ? AND fridge_id = ? AND deleted_at_s IS NOT NULL`,
      )
      .bind(itemId, fridgeId),
    db
      .prepare(
        "UPDATE inventory SET deleted_at_s = NULL WHERE id = ? AND fridge_id = ? AND deleted_at_s IS NOT NULL",
      )
      .bind(itemId, fridgeId),
  ]);
  return (restored?.meta.changes ?? 0) > 0;
}

export async function deleteInventoryItem(
  db: D1Database,
  photos: R2Bucket,
  fridgeId: string,
  itemId: string,
  source: "WEB_MANUAL" | "CAMERA" = "WEB_MANUAL",
): Promise<boolean> {
  const [, deleted] = await db.batch<{ image_storage_path: string | null }>([
    db
      .prepare(
        `INSERT INTO inventory_activity (fridge_id, timestamp_s, action, name_th, name_en, source)
       SELECT fridge_id, unixepoch(), 'deleted', name_th, name_en, ?
       FROM inventory WHERE id = ? AND fridge_id = ? AND deleted_at_s IS NULL`,
      )
      .bind(source, itemId, fridgeId),
    db
      .prepare(
        "DELETE FROM inventory WHERE id = ? AND fridge_id = ? AND deleted_at_s IS NULL RETURNING image_storage_path",
      )
      .bind(itemId, fridgeId),
  ]);
  const row = deleted?.results[0];

  if (!row) return false;

  const key = inventoryPhotoKey(row.image_storage_path, fridgeId);
  if (key) await retireUnreferencedPhoto(db, photos, key);
  return true;
}

export async function readInventoryPhoto(
  db: D1Database,
  photos: R2Bucket,
  fridgeId: string,
  itemId: string,
): Promise<R2ObjectBody | null> {
  const row = await db
    .prepare(
      "SELECT image_storage_path FROM inventory WHERE id = ? AND fridge_id = ? AND deleted_at_s IS NULL",
    )
    .bind(itemId, fridgeId)
    .first<{ image_storage_path: string | null }>();

  const key = inventoryPhotoKey(row?.image_storage_path, fridgeId);
  if (!key) return null;
  return photos.get(key);
}

const TELEMETRY_WINDOWS_S: Record<"1h" | "24h" | "7d" | "30d", number> = {
  "1h": 3600,
  "24h": 86_400,
  "7d": 604_800,
  "30d": 2_592_000,
};

const TELEMETRY_BUCKET_S: Record<"24h" | "7d" | "30d", number> = {
  "24h": 300,
  "7d": 1800,
  "30d": 7200,
};

type TelemetryRange = "1h" | "24h" | "7d" | "30d" | "all";

type TelemetrySampleRow = {
  node_id: string;
  timestamp_s: number;
  temp_celsius: number | null;
  voc_index: number | null;
  light_ldr: number | null;
};

function normalizeTelemetryRange(range: string | undefined): TelemetryRange {
  if (
    range === "1h" ||
    range === "24h" ||
    range === "7d" ||
    range === "30d" ||
    range === "all"
  ) {
    return range;
  }
  return "1h";
}

async function queryBucketedTelemetry(
  db: D1Database,
  fridgeId: string,
  sinceS: number,
  nowS: number,
  bucketS: number,
): Promise<TelemetrySampleRow[]> {
  const { results } = await db
    .prepare(
      `SELECT node_id,
              CAST(AVG(timestamp_s) AS INTEGER) AS timestamp_s,
              ROUND(AVG(temp_celsius), 2) AS temp_celsius,
              CAST(ROUND(AVG(voc_index)) AS INTEGER) AS voc_index,
              CAST(ROUND(MAX(light_ldr)) AS INTEGER) AS light_ldr
       FROM telemetry_samples
       WHERE fridge_id = ? AND timestamp_s >= ? AND timestamp_s <= ?
       GROUP BY node_id, CAST(timestamp_s / ? AS INTEGER)
       ORDER BY timestamp_s ASC`,
    )
    .bind(fridgeId, sinceS, nowS, bucketS)
    .all<TelemetrySampleRow>();
  return results;
}

export async function queryTelemetryHistory(
  db: D1Database,
  fridgeId: string,
  range: string | undefined,
  nowS: number,
): Promise<TelemetrySampleRow[]> {
  const resolved = normalizeTelemetryRange(range);
  if (resolved === "1h") {
    const sinceS = Math.max(0, nowS - TELEMETRY_WINDOWS_S["1h"]);
    const { results } = await db
      .prepare(
        `SELECT node_id, timestamp_s, temp_celsius, voc_index, light_ldr
         FROM telemetry_samples
         WHERE fridge_id = ? AND timestamp_s >= ? AND timestamp_s <= ?
         ORDER BY timestamp_s DESC
         LIMIT 2000`,
      )
      .bind(fridgeId, sinceS, nowS)
      .all<TelemetrySampleRow>();
    return results.reverse();
  }

  if (resolved === "all") {
    const stats = await db
      .prepare(
        `SELECT MIN(timestamp_s) AS min_s, MAX(timestamp_s) AS max_s, COUNT(*) AS n
         FROM telemetry_samples
         WHERE fridge_id = ? AND timestamp_s <= ?`,
      )
      .bind(fridgeId, nowS)
      .first<{ min_s: number | null; max_s: number | null; n: number }>();
    if (!stats || stats.n === 0 || stats.min_s === null || stats.max_s === null)
      return [];
    if (stats.n <= 500) {
      const { results } = await db
        .prepare(
          `SELECT node_id, timestamp_s, temp_celsius, voc_index, light_ldr
           FROM telemetry_samples
           WHERE fridge_id = ? AND timestamp_s <= ?
           ORDER BY timestamp_s ASC`,
        )
        .bind(fridgeId, nowS)
        .all<TelemetrySampleRow>();
      return results;
    }
    const bucketS = Math.max(60, Math.ceil((stats.max_s - stats.min_s) / 300));
    return queryBucketedTelemetry(db, fridgeId, stats.min_s, nowS, bucketS);
  }

  const sinceS = Math.max(0, nowS - TELEMETRY_WINDOWS_S[resolved]);
  return queryBucketedTelemetry(
    db,
    fridgeId,
    sinceS,
    nowS,
    TELEMETRY_BUCKET_S[resolved],
  );
}

export async function queryTelemetryPage(
  db: D1Database,
  fridgeId: string,
  options: {
    range: string | undefined;
    nodeId: string | undefined;
    pageRaw: string | undefined;
    pageSizeRaw: string | undefined;
    nowS: number;
  },
) {
  const resolved = normalizeTelemetryRange(options.range);
  const sinceS =
    resolved === "all"
      ? 0
      : Math.max(0, options.nowS - TELEMETRY_WINDOWS_S[resolved]);
  const parsedSize = options.pageSizeRaw
    ? Number.parseInt(options.pageSizeRaw, 10)
    : 10;
  const pageSize =
    Number.isFinite(parsedSize) && parsedSize > 0
      ? Math.min(parsedSize, 100)
      : 10;
  const parsedPage = options.pageRaw ? Number.parseInt(options.pageRaw, 10) : 1;
  const requestedPage =
    Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  const nodeFilter = options.nodeId?.trim() || undefined;

  const whereClause = nodeFilter
    ? "fridge_id = ? AND node_id = ? AND timestamp_s >= ? AND timestamp_s <= ?"
    : "fridge_id = ? AND timestamp_s >= ? AND timestamp_s <= ?";
  const whereArgs: (string | number)[] = nodeFilter
    ? [fridgeId, nodeFilter, sinceS, options.nowS]
    : [fridgeId, sinceS, options.nowS];

  const countRow = await db
    .prepare(
      `SELECT COUNT(*) AS total FROM telemetry_samples WHERE ${whereClause}`,
    )
    .bind(...whereArgs)
    .first<{ total: number }>();
  const total = countRow?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(requestedPage, totalPages);
  const offset = (page - 1) * pageSize;

  const { results } = await db
    .prepare(
      `SELECT node_id, timestamp_s, temp_celsius, voc_index, light_ldr
       FROM telemetry_samples
       WHERE ${whereClause}
       ORDER BY timestamp_s DESC
       LIMIT ? OFFSET ?`,
    )
    .bind(...whereArgs, pageSize, offset)
    .all<TelemetrySampleRow>();

  return { samples: results, total, page, pageSize, totalPages };
}

export async function getLatestStatus(db: D1Database, fridgeId: string) {
  const row = await db
    .prepare(
      "SELECT gateway_seen_s, received_s, nodes_json FROM system_status WHERE fridge_id = ?",
    )
    .bind(fridgeId)
    .first<{
      gateway_seen_s: number;
      received_s: number;
      nodes_json: string;
    }>();

  if (!row) return null;
  try {
    return {
      gateway_seen_s: row.gateway_seen_s,
      received_s: row.received_s,
      nodes: JSON.parse(row.nodes_json) as unknown[],
    };
  } catch {
    return null;
  }
}

export async function listDoorEvents(
  db: D1Database,
  fridgeId: string,
  limitRaw: string | undefined,
  nowS = Math.floor(Date.now() / 1000),
) {
  const parsed = limitRaw ? Number.parseInt(limitRaw, 10) : 50;
  const limit =
    Number.isFinite(parsed) && parsed > 0 ? Math.min(parsed, 200) : 50;
  const { results } = await db
    .prepare(
      `SELECT node_id, timestamp_s, status
       FROM door_events
       WHERE fridge_id = ? AND timestamp_s <= ?
       ORDER BY timestamp_s DESC
       LIMIT ?`,
    )
    .bind(fridgeId, nowS, limit)
    .all<{ node_id: string; timestamp_s: number; status: string }>();
  return results;
}
