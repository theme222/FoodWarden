import { LinePairingError } from "./line-pairing";
import { retireUnreferencedPhotos } from "./storage";
import type { AppBindings } from "../types";
import {
  doorLineMessage,
  doorNotices,
  formatYesterdaySummary,
  fridgePath,
  lineFoodLabel,
  lineMessage,
  liveSummaryLineMessage,
  sensorLineMessage,
  shortLineLabel,
  type LineTestState,
} from "./line-messages";
import {
  DEMO_ALERT_COOLDOWN_S,
  isDemoFridge,
  isDemoTelemetryNode,
  previousDayDoorFaults,
  previousDaySensorAlerts,
} from "./telemetry-alerts";
import type { DoorEvent, DoorEventStatus } from "./door-events";
import { addDaysToIsoDate, bangkokIsoDate } from "./gemini";
import {
  LINE_MAX_MESSAGES_PER_REQUEST,
  LINE_MAX_TEXT_LENGTH,
  capLineText,
  classifyLinePushResponse,
  type LinePushResult,
} from "./line-format";
import type { TelemetrySample } from "./telemetry";

const DEFAULT_LINE_BASE_URL = "https://api.line.me";
const DOOR_ALERT_COOLDOWN_S = 300;
const TELEMETRY_ALERT_COOLDOWN_S = 1800;
const DAILY_DIGEST_COOLDOWN_S = 20 * 3600;
const ORPHAN_CROP_MAX_AGE_S = 86_400;

interface LineTextMessage {
  type: "text";
  text: string;
}

interface FridgeAlertConfig {
  id: string;
  name: string;
  line_target_id: string;
}

const DOOR_ALERT_META: Partial<
  Record<
    DoorEventStatus,
    { alertType: string; notice: readonly [string, string] }
  >
> = {
  OBSTRUCTION_ERROR: {
    alertType: "door_obstruction",
    notice: doorNotices.OBSTRUCTION_ERROR,
  },
  TIMEOUT_ERROR: {
    alertType: "door_timeout",
    notice: doorNotices.TIMEOUT_ERROR,
  },
  FAULT_LOCKOUT: {
    alertType: "door_fault_lockout",
    notice: doorNotices.FAULT_LOCKOUT,
  },
  CONTRADICTION_ERROR: {
    alertType: "door_contradiction",
    notice: doorNotices.CONTRADICTION_ERROR,
  },
};

export async function tryAcquireAlertCooldown(
  db: D1Database,
  fridgeId: string,
  alertType: string,
  nowS: number,
  cooldownS: number,
): Promise<boolean> {
  const result = await db
    .prepare(
      `INSERT INTO alert_cooldowns (fridge_id, alert_type, last_sent_s)
       VALUES (?, ?, ?)
       ON CONFLICT (fridge_id, alert_type) DO UPDATE
       SET last_sent_s = excluded.last_sent_s
       WHERE excluded.last_sent_s - alert_cooldowns.last_sent_s >= ?`,
    )
    .bind(fridgeId, alertType, nowS, cooldownS)
    .run();
  return (result.meta.changes ?? 0) > 0;
}

async function sendLinePush(
  env: AppBindings,
  targetId: string,
  messages: LineTextMessage[],
  retryKey: string,
): Promise<LinePushResult> {
  const token = env.LINE_CHANNEL_ACCESS_TOKEN?.trim();
  const to = targetId.trim();
  if (!token || !to || messages.length === 0) {
    return { outcome: "retry", rateLimited: false, retryAfterS: null };
  }

  const baseUrl = (
    env.LINE_API_BASE_URL?.trim() || DEFAULT_LINE_BASE_URL
  ).replace(/\/+$/, "");
  try {
    const response = await fetch(`${baseUrl}/v2/bot/message/push`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        "X-Line-Retry-Key": retryKey,
      },
      signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({
        to,
        messages: messages
          .slice(0, LINE_MAX_MESSAGES_PER_REQUEST)
          .map((msg) => ({
            type: "text",
            text: capLineText(msg.text, LINE_MAX_TEXT_LENGTH),
          })),
      }),
    });
    return await classifyLinePushResponse(response);
  } catch {
    return { outcome: "retry", rateLimited: false, retryAfterS: null };
  }
}

async function getFridgeAlertConfig(
  db: D1Database,
  fridgeId: string,
): Promise<FridgeAlertConfig | null> {
  const row = await db
    .prepare("SELECT id, name, line_target_id FROM fridges WHERE id = ?")
    .bind(fridgeId)
    .first<{ id: string; name: string; line_target_id: string | null }>();
  const target = row?.line_target_id?.trim();
  if (!row || !target) return null;
  return { id: row.id, name: row.name, line_target_id: target };
}

export async function maybeSendDoorSafetyAlerts(
  env: AppBindings,
  fridgeId: string,
  events: DoorEvent[],
  nowS: number,
  dispatch = true,
): Promise<number> {
  if (!env.LINE_CHANNEL_ACCESS_TOKEN?.trim()) return 0;
  const criticalEvents = events.filter((ev) => DOOR_ALERT_META[ev.status]);
  if (criticalEvents.length === 0) return 0;

  const config = await getFridgeAlertConfig(env.DB, fridgeId);
  if (!config) return 0;

  const cooldownS = isDemoFridge(env, fridgeId)
    ? DEMO_ALERT_COOLDOWN_S
    : DOOR_ALERT_COOLDOWN_S;
  const seenStatuses = new Set<DoorEventStatus>();
  let sentCount = 0;

  for (const event of criticalEvents) {
    if (seenStatuses.has(event.status)) continue;
    seenStatuses.add(event.status);

    const meta = DOOR_ALERT_META[event.status];
    if (!meta) continue;

    const sent = await queueLineAlert(
      env,
      fridgeId,
      meta.alertType,
      config.line_target_id,
      [
        {
          type: "text",
          text: doorLineMessage(
            env,
            fridgeId,
            config.name,
            event.timestamp_s,
            meta.notice,
          ),
        },
      ],
      nowS,
      cooldownS,
      criticalEvents
        .filter((e) => e.status === event.status)
        .map((e) => JSON.stringify([e.node_id, e.timestamp_s, e.status])),
      dispatch,
    );
    if (sent) sentCount += 1;
  }

  return sentCount;
}

export async function maybeSendTelemetryAlerts(
  env: AppBindings,
  fridgeId: string,
  samples: TelemetrySample[],
  nowS: number,
  dispatch = true,
): Promise<number> {
  if (!env.LINE_CHANNEL_ACCESS_TOKEN?.trim() || samples.length === 0) return 0;

  let maxVoc: number | null = null;
  let maxTemp: number | null = null;
  for (const sample of samples) {
    if (
      sample.voc_index !== null &&
      (maxVoc === null || sample.voc_index > maxVoc)
    ) {
      maxVoc = sample.voc_index;
    }
    if (
      sample.temp_celsius !== null &&
      (maxTemp === null || sample.temp_celsius > maxTemp)
    ) {
      maxTemp = sample.temp_celsius;
    }
  }

  const pending: Array<{ alertType: string; text: string }> = [];
  if (maxVoc !== null && maxVoc >= 250) {
    pending.push({
      alertType: "voc_high",
      text: "",
    });
  }
  if (maxTemp !== null && maxTemp > 8.0) {
    pending.push({
      alertType: "temp_high",
      text: "",
    });
  }
  if (pending.length === 0) return 0;

  const config = await getFridgeAlertConfig(env.DB, fridgeId);
  if (!config) return 0;

  let sentCount = 0;
  for (const alert of pending) {
    const warm = alert.alertType === "temp_high";
    const value = warm ? maxTemp : maxVoc;
    const reading = samples.find((sample) =>
      warm ? sample.temp_celsius === value : sample.voc_index === value,
    );
    if (!reading || value === null) continue;
    const cooldownS =
      isDemoFridge(env, fridgeId) && isDemoTelemetryNode(reading.node_id)
        ? DEMO_ALERT_COOLDOWN_S
        : TELEMETRY_ALERT_COOLDOWN_S;
    const text = sensorLineMessage(
      env,
      fridgeId,
      config.name,
      reading.timestamp_s,
      warm ? "temperature" : "voc",
      value,
      reading.node_id,
    );

    const sent = await queueLineAlert(
      env,
      fridgeId,
      alert.alertType,
      config.line_target_id,
      [{ type: "text", text }],
      nowS,
      cooldownS,
      samples
        .filter((sample) =>
          alert.alertType === "voc_high"
            ? sample.voc_index !== null && sample.voc_index >= 250
            : sample.temp_celsius !== null && sample.temp_celsius > 8,
        )
        .map((sample) => JSON.stringify([sample.node_id, sample.timestamp_s])),
      dispatch,
    );
    if (sent) sentCount += 1;
  }

  return sentCount;
}

async function cleanupOrphanedFoodCrops(
  db: D1Database,
  photos: R2Bucket,
  nowS: number,
): Promise<number> {
  const { results } = await db
    .prepare(
      "SELECT image_storage_path FROM inventory WHERE image_storage_path IS NOT NULL",
    )
    .all<{ image_storage_path: string }>();

  const referencedKeys = new Set(
    results.map((row) => row.image_storage_path.replace(/^\/storage\//, "")),
  );

  const staleKeys: string[] = [];
  let cursor: string | undefined;

  while (true) {
    const page = await photos.list({
      prefix: "food_crops/",
      limit: 1000,
      ...(cursor ? { cursor } : {}),
    });

    for (const obj of page.objects) {
      if (referencedKeys.has(obj.key)) continue;
      const uploadedS = Math.floor(obj.uploaded.getTime() / 1000);
      if (nowS - uploadedS >= ORPHAN_CROP_MAX_AGE_S) {
        staleKeys.push(obj.key);
      }
    }

    if (!page.truncated || !page.cursor) break;
    cursor = page.cursor;
  }

  return retireUnreferencedPhotos(db, photos, staleKeys);
}

async function dispatchDailyExpiryDigests(
  env: AppBindings,
  nowS: number,
): Promise<number> {
  if (!env.LINE_CHANNEL_ACCESS_TOKEN?.trim()) return 0;

  const { results: fridges } = await env.DB.prepare(
    `SELECT id, name, line_target_id
     FROM fridges
     WHERE line_target_id IS NOT NULL AND trim(line_target_id) != ''`,
  ).all<FridgeAlertConfig>();

  if (fridges.length === 0) return 0;

  const today = bangkokIsoDate(nowS);
  const cutoff = addDaysToIsoDate(today, 2);
  let sentFridges = 0;

  for (const fridge of fridges) {
    const { results: items } = await env.DB.prepare(
      `SELECT name_th, name_en, estimated_expiry_date, COUNT(*) OVER () AS total
       FROM inventory
       WHERE fridge_id = ? AND deleted_at_s IS NULL AND estimated_expiry_date <= ?
       ORDER BY estimated_expiry_date ASC, check_in_timestamp_s ASC, id ASC LIMIT 3`,
    )
      .bind(fridge.id, cutoff)
      .all<{
        name_th: string;
        name_en: string;
        estimated_expiry_date: string;
        total: number;
      }>();

    const [faults, sensorAlerts] = await Promise.all([
      previousDayDoorFaults(env.DB, fridge.id, nowS),
      previousDaySensorAlerts(env.DB, fridge.id, nowS),
    ]);
    if (items.length === 0 && faults === 0 && sensorAlerts === 0) continue;

    const total = items[0]?.total ?? 0;
    const message = lineMessage(
      env,
      `☀️ สรุปตู้เย็นเช้านี้ · ${shortLineLabel(fridge.name)}`,
      [
        total > 0 ? `อาหารที่ควรตรวจ ${total} รายการ` : "",
        ...items.map((item) => `• ${lineFoodLabel(item, today)}`),
        total > 3 ? `• และอีก ${total - 3} รายการ` : "",
        formatYesterdaySummary(faults, sensorAlerts),
      ],
      total > 0 ? "ตรวจอาหารในตู้" : "เปิดตู้เย็น",
      fridgePath(fridge.id),
    );

    const sent = await queueLineAlert(
      env,
      fridge.id,
      "daily_expiry_digest",
      fridge.line_target_id,
      [{ type: "text", text: message }],
      nowS,
      DAILY_DIGEST_COOLDOWN_S,
      [today],
    );
    if (sent) sentFridges += 1;
  }

  return sentFridges;
}

const RETENTION_WINDOW_S = 30 * 86_400;
const RETENTION_BATCH_LIMIT = 500;

async function pruneExpiredOperationalRows(
  db: D1Database,
  nowS: number,
): Promise<void> {
  const cutoffS = nowS - RETENTION_WINDOW_S;
  await db.batch([
    db
      .prepare(
        `DELETE FROM line_outbox
         WHERE rowid IN (
           SELECT rowid FROM line_outbox
           WHERE created_s < ? AND lease_until_s <= ?
           LIMIT ?
         )`,
      )
      .bind(cutoffS, nowS, RETENTION_BATCH_LIMIT),
    db
      .prepare(
        `DELETE FROM user_line_outbox
         WHERE rowid IN (
           SELECT rowid FROM user_line_outbox
           WHERE created_s < ? AND lease_until_s <= ?
           LIMIT ?
         )`,
      )
      .bind(cutoffS, nowS, RETENTION_BATCH_LIMIT),
    db
      .prepare(
        `DELETE FROM draft_operations
         WHERE rowid IN (
           SELECT rowid FROM draft_operations
           WHERE created_s < ? AND state IN ('done', 'pending')
           LIMIT ?
         )`,
      )
      .bind(cutoffS, RETENTION_BATCH_LIMIT),
    db
      .prepare(
        `DELETE FROM ai_reservations
         WHERE rowid IN (
           SELECT rowid FROM ai_reservations
           WHERE started_s < ? AND active_until_s < ?
           LIMIT ?
         )`,
      )
      .bind(cutoffS, cutoffS, RETENTION_BATCH_LIMIT),
    db
      .prepare(
        `DELETE FROM line_webhook_attempts
         WHERE rowid IN (
           SELECT rowid FROM line_webhook_attempts
           WHERE created_at_s < ?
           LIMIT ?
         )`,
      )
      .bind(cutoffS, RETENTION_BATCH_LIMIT),
    db
      .prepare(
        `DELETE FROM line_pairing_codes
         WHERE rowid IN (
           SELECT rowid FROM line_pairing_codes
           WHERE expires_at_s < ? OR (revoked = 1 AND created_at_s < ?)
           LIMIT ?
         )`,
      )
      .bind(cutoffS, cutoffS, RETENTION_BATCH_LIMIT),
  ]);
}

export async function runDailyCronTasks(
  env: AppBindings,
  nowS: number,
): Promise<{ deletedCrops: number; digestsSent: number }> {
  const [cropOutcome, digestOutcome] = await Promise.allSettled([
    cleanupOrphanedFoodCrops(env.DB, env.PHOTOS, nowS),
    dispatchDailyExpiryDigests(env, nowS),
    pruneExpiredOperationalRows(env.DB, nowS),
  ]);

  return {
    deletedCrops: cropOutcome.status === "fulfilled" ? cropOutcome.value : 0,
    digestsSent: digestOutcome.status === "fulfilled" ? digestOutcome.value : 0,
  };
}

async function queueLineAlert(
  env: AppBindings,
  fridgeId: string,
  alertType: string,
  targetId: string,
  messages: LineTextMessage[],
  nowS: number,
  cooldownS: number,
  eventKeys: string[],
  dispatch = true,
): Promise<boolean> {
  const boundedMessages = messages
    .slice(0, LINE_MAX_MESSAGES_PER_REQUEST)
    .map((msg) => ({
      type: "text" as const,
      text: capLineText(msg.text, LINE_MAX_TEXT_LENGTH),
    }));
  const id = crypto.randomUUID();
  const [insert] = await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO line_outbox (id, fridge_id, alert_type, target_id, messages_json, created_s, next_attempt_s)
      SELECT ?, ?, ?, ?, ?, ?, ? WHERE NOT EXISTS
      (SELECT 1 FROM alert_cooldowns WHERE fridge_id = ? AND alert_type = ? AND ? - last_sent_s < ?)
      AND NOT EXISTS (SELECT 1 FROM line_outbox WHERE fridge_id = ? AND alert_type = ? AND failed = 0)
      AND EXISTS (SELECT 1 FROM json_each(?) e WHERE NOT EXISTS (SELECT 1 FROM line_alert_events WHERE fridge_id = ? AND alert_type = ? AND event_key = e.value))`,
    ).bind(
      id,
      fridgeId,
      alertType,
      targetId,
      JSON.stringify(boundedMessages),
      nowS,
      nowS,
      fridgeId,
      alertType,
      nowS,
      cooldownS,
      fridgeId,
      alertType,
      JSON.stringify(eventKeys),
      fridgeId,
      alertType,
    ),
    env.DB.prepare(
      `INSERT INTO alert_cooldowns(fridge_id, alert_type, last_sent_s)
      SELECT ?, ?, ? WHERE EXISTS (SELECT 1 FROM line_outbox WHERE id = ?)
      ON CONFLICT(fridge_id, alert_type) DO UPDATE SET last_sent_s = excluded.last_sent_s`,
    ).bind(fridgeId, alertType, nowS, id),
    env.DB.prepare(
      "INSERT INTO line_alert_events (fridge_id, alert_type, event_key) SELECT ?, ?, value FROM json_each(?) WHERE true ON CONFLICT DO NOTHING",
    ).bind(fridgeId, alertType, JSON.stringify(eventKeys)),
  ]);
  if (!insert?.meta.changes) return false;
  return !dispatch || (await dispatchLineOutbox(env, nowS, id)) > 0;
}

export async function dispatchLineOutbox(
  env: AppBindings,
  nowS: number,
  onlyId?: string,
  fridgeId?: string,
): Promise<number> {
  if (!env.LINE_CHANNEL_ACCESS_TOKEN?.trim()) return 0;
  const { results: pending } = await env.DB.prepare(
    "SELECT id FROM line_outbox WHERE failed = 0 AND next_attempt_s <= ? AND lease_until_s <= ? AND (? IS NULL OR id = ?) AND (? IS NULL OR fridge_id = ?) ORDER BY next_attempt_s LIMIT 50",
  )
    .bind(
      nowS,
      nowS,
      onlyId ?? null,
      onlyId ?? null,
      fridgeId ?? null,
      fridgeId ?? null,
    )
    .all<{ id: string }>();
  let sent = 0;
  for (const { id } of pending) {
    const lease = crypto.randomUUID();
    const row = await env.DB.prepare(
      "UPDATE line_outbox SET lease_until_s = ?, lease_token = ?, attempts = attempts + 1 WHERE id = ? AND failed = 0 AND lease_until_s <= ? AND next_attempt_s <= ? RETURNING target_id, messages_json, attempts, created_s",
    )
      .bind(nowS + 30, lease, id, nowS, nowS)
      .first<{
        target_id: string;
        messages_json: string;
        attempts: number;
        created_s: number;
      }>();
    if (!row) continue;
    // LINE retry keys expire at 24h. Retain expired attempts for inspection, never resend ambiguously accepted messages after expiry.
    if (nowS - row.created_s >= 23 * 3600) {
      await env.DB.prepare(
        "UPDATE line_outbox SET failed = 1, lease_until_s = 0 WHERE id = ? AND lease_token = ?",
      )
        .bind(id, lease)
        .run();
      continue;
    }
    const current = await env.DB.prepare(
      "SELECT line_target_id FROM fridges WHERE id = (SELECT fridge_id FROM line_outbox WHERE id = ?)",
    )
      .bind(id)
      .first<{ line_target_id: string | null }>();
    if (current?.line_target_id?.trim() !== row.target_id.trim()) {
      await env.DB.prepare(
        "UPDATE line_outbox SET failed = 1, lease_until_s = 0 WHERE id = ? AND lease_token = ?",
      )
        .bind(id, lease)
        .run();
      continue;
    }
    const result = await sendLinePush(
      env,
      row.target_id,
      JSON.parse(row.messages_json) as LineTextMessage[],
      id,
    );
    if (result.outcome === "accepted") {
      await env.DB.prepare(
        "DELETE FROM line_outbox WHERE id = ? AND lease_token = ?",
      )
        .bind(id, lease)
        .run();
      sent++;
    } else if (result.outcome === "rejected") {
      await env.DB.prepare(
        "UPDATE line_outbox SET failed = 1, lease_until_s = 0 WHERE id = ? AND lease_token = ?",
      )
        .bind(id, lease)
        .run();
    } else {
      const backoffS = Math.min(3600, 30 * 2 ** Math.min(row.attempts - 1, 7));
      const delayS =
        result.retryAfterS !== null
          ? Math.max(backoffS, result.retryAfterS)
          : backoffS;
      await env.DB.prepare(
        "UPDATE line_outbox SET lease_until_s = 0, next_attempt_s = ? WHERE id = ? AND lease_token = ?",
      )
        .bind(nowS + delayS, id, lease)
        .run();
      if (result.rateLimited) break;
    }
  }
  return sent;
}
export async function enqueueFridgeLineTest(
  env: AppBindings,
  fridgeId: string,
  nowS: number,
): Promise<LineTestState> {
  const config = await getFridgeAlertConfig(env.DB, fridgeId);
  if (!config)
    throw new LinePairingError("Connect this fridge to LINE first.", 409);
  if (
    !(await tryAcquireAlertCooldown(
      env.DB,
      fridgeId,
      "line_test_request",
      nowS,
      60,
    ))
  )
    throw new LinePairingError(
      "Please wait one minute before another test.",
      429,
    );
  const accepted = await queueLineAlert(
    env,
    fridgeId,
    "line_test",
    config.line_target_id,
    [
      {
        type: "text",
        text: lineMessage(
          env,
          "✅ ทดสอบแจ้งเตือน LINE ของตู้เย็นสำเร็จ",
          [
            shortLineLabel(config.name),
            "พร้อมรับแจ้งเตือนเมื่อประตู อุณหภูมิ หรือกลิ่นผิดปกติ",
          ],
          "ดูการตั้งค่า LINE",
          `${fridgePath(config.id)}/settings#line-connection`,
        ),
      },
    ],
    nowS,
    0,
    [crypto.randomUUID()],
  );
  if (accepted) return "accepted";
  const latest = await env.DB.prepare(
    "SELECT failed FROM line_outbox WHERE fridge_id=? AND alert_type='line_test' ORDER BY created_s DESC LIMIT 1",
  )
    .bind(fridgeId)
    .first<{ failed: number }>();
  return latest?.failed ? "failed" : "queued";
}

export async function enqueueFridgeLiveAlert(
  env: AppBindings,
  fridgeId: string,
  nowS: number,
): Promise<LineTestState> {
  const config = await getFridgeAlertConfig(env.DB, fridgeId);
  if (!config)
    throw new LinePairingError("Connect this fridge to LINE first.", 409);
  if (
    !(await tryAcquireAlertCooldown(
      env.DB,
      fridgeId,
      "line_live_alert_request",
      nowS,
      30,
    ))
  )
    throw new LinePairingError(
      "Please wait 30 seconds before sending another live alert.",
      429,
    );
  const today = bangkokIsoDate(nowS);
  const cutoff = addDaysToIsoDate(today, 2);
  const [latest, latestDoor, inventoryRows, expiringRow] = await Promise.all([
    env.DB.prepare(
      `SELECT node_id, timestamp_s, temp_celsius, voc_index, light_ldr
       FROM telemetry_samples
       WHERE fridge_id = ?
       ORDER BY timestamp_s DESC
       LIMIT 1`,
    )
      .bind(fridgeId)
      .first<TelemetrySample>(),
    env.DB.prepare(
      `SELECT node_id, timestamp_s, status
       FROM door_events
       WHERE fridge_id = ?
       ORDER BY timestamp_s DESC, rowid DESC
       LIMIT 1`,
    )
      .bind(fridgeId)
      .first<DoorEvent>(),
    env.DB.prepare(
      `SELECT name_th, name_en, estimated_expiry_date, COUNT(*) OVER () AS total
       FROM inventory
       WHERE fridge_id = ? AND deleted_at_s IS NULL
       ORDER BY estimated_expiry_date ASC, check_in_timestamp_s ASC, id ASC
       LIMIT 5`,
    )
      .bind(fridgeId)
      .all<{
        name_th: string;
        name_en: string;
        estimated_expiry_date: string;
        total: number;
      }>(),
    env.DB.prepare(
      `SELECT COUNT(*) AS n
       FROM inventory
       WHERE fridge_id = ? AND deleted_at_s IS NULL AND estimated_expiry_date <= ?`,
    )
      .bind(fridgeId, cutoff)
      .first<{ n: number }>(),
  ]);
  const totalItems = inventoryRows.results[0]?.total ?? 0;
  const messages: LineTextMessage[] = [
    {
      type: "text",
      text: liveSummaryLineMessage(env, {
        fridgeId,
        name: config.name,
        nowS,
        today,
        telemetry: latest ?? null,
        door: latestDoor ?? null,
        items: inventoryRows.results,
        totalItems,
        expiringCount: expiringRow?.n ?? 0,
      }),
    },
  ];
  if (latest?.temp_celsius != null && latest.temp_celsius > 8) {
    messages.push({
      type: "text",
      text: sensorLineMessage(
        env,
        fridgeId,
        config.name,
        latest.timestamp_s,
        "temperature",
        latest.temp_celsius,
        latest.node_id,
      ),
    });
  }
  if (latest?.voc_index != null && latest.voc_index >= 250) {
    messages.push({
      type: "text",
      text: sensorLineMessage(
        env,
        fridgeId,
        config.name,
        latest.timestamp_s,
        "voc",
        latest.voc_index,
        latest.node_id,
      ),
    });
  }
  const accepted = await queueLineAlert(
    env,
    fridgeId,
    "line_live_alert",
    config.line_target_id,
    messages,
    nowS,
    0,
    [crypto.randomUUID()],
  );
  if (accepted) return "accepted";
  const outboxRow = await env.DB.prepare(
    "SELECT failed FROM line_outbox WHERE fridge_id=? AND alert_type='line_live_alert' ORDER BY created_s DESC LIMIT 1",
  )
    .bind(fridgeId)
    .first<{ failed: number }>();
  return outboxRow?.failed ? "failed" : "queued";
}
