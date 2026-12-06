import { logWarn } from "./logger";

type AuditAction =
  | "fridge_deleted"
  | "fridge_settings_updated"
  | "gateway_token_rotated"
  | "member_upserted"
  | "member_removed"
  | "fridge_line_disconnected";

export interface AuditEntry {
  fridgeId: string | null;
  actorEmail?: string | null;
  actorUserId?: string | null;
  action: AuditAction;
  detail?: Record<string, unknown>;
  createdAtS?: number;
}

export async function recordAudit(
  db: D1Database,
  entry: AuditEntry,
): Promise<void> {
  const createdAtS = entry.createdAtS ?? Math.floor(Date.now() / 1000);
  const detailJson = entry.detail ? JSON.stringify(entry.detail) : null;
  try {
    await db
      .prepare(
        `INSERT INTO audit_log (id, fridge_id, actor_email, actor_user_id, action, detail_json, created_at_s)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        crypto.randomUUID(),
        entry.fridgeId,
        entry.actorEmail ?? null,
        entry.actorUserId ?? null,
        entry.action,
        detailJson,
        createdAtS,
      )
      .run();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/no such table:\s*audit_log/i.test(message)) {
      logWarn("audit.table_missing", {
        action: entry.action,
        fridge_id: entry.fridgeId,
      });
      return;
    }
    throw error;
  }
}
