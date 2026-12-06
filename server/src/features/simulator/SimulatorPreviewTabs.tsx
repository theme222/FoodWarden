import { LogOut, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  summarizeDeviceHealth,
  tierBadge,
} from "@/features/devices/device-health";
import { FridgeSchematic } from "@/features/devices/FridgeSchematic";
import type { FridgeRoomState } from "@/features/fridges/useFridgeRoom";
import { foodGroups } from "@/features/inventory/fefo";
import { CAT_EMOJIS } from "@/features/inventory/food-helpers";
import {
  foodStatus,
  relativeExpiryText,
} from "@/features/inventory/inventory-selectors";
import { deriveKpiSummary } from "@/features/monitoring/kpi-selectors";
import { categoryLabel, foodName, words } from "@/i18n/words";
import { localTimestamp } from "@/lib/format";
import type { Language } from "@/lib/types";
import { cn } from "@/lib/utils";
import type { SimulatorSender } from "./useSimulatorSender";

export function PreviewOverviewTab({
  base,
  room,
  now,
  sender,
  language,
}: {
  base: string;
  room: FridgeRoomState;
  now: number;
  sender: SimulatorSender;
  language: Language;
}) {
  const th = language === "th";
  const t = words[language];
  const tiles = deriveKpiSummary(
    room.latest,
    room.doorEvents ?? [],
    now,
    language,
  );
  const groups = foodGroups(room.inventory ?? []);
  const kpiTitles = {
    temperature: t.temperature,
    voc: t.voc,
    light: t.light,
    door: th ? "ประตูล่าสุด" : "Door",
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-2">
        {tiles.map((tile) => (
          <div
            key={tile.id}
            className={cn(
              "flex flex-col gap-0.5 rounded-xl border p-2.5",
              tile.alert
                ? "border-bad-border bg-bad-surface text-bad-ink"
                : tile.tone === "dark"
                  ? "border-primary/20 bg-primary text-primary-foreground"
                  : tile.tone === "limey"
                    ? "border-border bg-lime-soft text-foreground"
                    : "border-border bg-muted/40 text-foreground",
            )}
          >
            <span className="text-xs font-medium opacity-85">
              {kpiTitles[tile.id]}
            </span>
            <div className="flex items-baseline gap-1 font-bold tabular-nums">
              <span className="text-lg">{tile.reading}</span>
              {tile.unit && (
                <span className="text-xs font-medium opacity-80">
                  {tile.unit}
                </span>
              )}
            </div>
            <span className="text-xs font-medium opacity-90">
              {tile.verdict}
            </span>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2 text-xs font-semibold text-muted-foreground">
          <span>
            {th
              ? `อาหารในตู้ (${room.inventory?.length ?? 0} ชิ้น)`
              : `Inventory (${room.inventory?.length ?? 0})`}
          </span>
          <Link
            to={`${base}/monitoring`}
            className="font-semibold text-leaf no-underline hover:underline"
          >
            {th ? "ดูกราฟเต็ม →" : "Charts →"}
          </Link>
        </div>
        {groups.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border px-3 py-5 text-center text-xs text-muted-foreground">
            {t.emptyFood}
          </div>
        ) : (
          <ul className="m-0 flex max-h-72 list-none flex-col gap-1.5 overflow-y-auto p-0">
            {groups.map((group) => {
              const item = group[0]!;
              const status = foodStatus(item, now);
              return (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-border/80 bg-muted/25 px-3 py-2"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="text-base" aria-hidden="true">
                      {CAT_EMOJIS[item.category] ?? "📦"}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-foreground">
                        {foodName(item, language)}
                        {group.length > 1 ? ` ×${group.length}` : ""}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                        <span>{categoryLabel(item.category, language)}</span>
                        <span>·</span>
                        <Badge
                          variant={status === "unknown" ? "neutral" : status}
                          size="compact"
                        >
                          {relativeExpiryText(item, now, language)}
                        </Badge>
                      </div>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="shrink-0"
                    disabled={sender.busy}
                    onClick={() =>
                      void sender.send("/api/inventory/checkout", {
                        item_id: item.id,
                      })
                    }
                  >
                    <LogOut size={13} aria-hidden="true" />
                    {th ? "นำออก" : "Out"}
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

export function PreviewDevicesTab({
  room,
  now,
  language,
}: {
  room: FridgeRoomState;
  now: number;
  language: Language;
}) {
  const t = words[language];
  const [selectedNode, setSelectedNode] = useState<string | null>(null);
  const health = summarizeDeviceHealth(room.heartbeat ?? null, now);
  const recentDoors = (room.doorEvents ?? []).slice(0, 5);

  return (
    <div className="flex flex-col gap-3">
      <FridgeSchematic
        summary={health}
        selectedId={selectedNode}
        onSelect={setSelectedNode}
        language={language}
      />
      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3 lg:grid-cols-1">
        {health.nodes.map(({ node, tier }) => (
          <div
            key={node.id}
            className="flex items-center justify-between gap-2 rounded-lg border border-border/80 bg-muted/25 px-3 py-1.5 text-xs"
          >
            <span className="font-mono font-bold text-foreground">
              {node.id}
            </span>
            <Badge
              variant={
                tier === "ok"
                  ? "fresh"
                  : tier === "late"
                    ? "soon"
                    : tier === "off"
                      ? "destructive"
                      : "neutral"
              }
            >
              {tierBadge(tier, language)}
            </Badge>
          </div>
        ))}
      </div>
      {recentDoors.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <div className="text-xs font-semibold text-muted-foreground">
            {t.doorEvents}
          </div>
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {recentDoors.map((event) => (
              <li
                key={`${event.nodeId}-${event.timestampS}-${event.status}`}
                className="flex items-center justify-between gap-2 rounded-lg border border-border/70 px-2.5 py-1.5 text-xs"
              >
                <span className="truncate font-medium text-foreground">
                  {t[`door_${event.status}` as keyof typeof t] ?? event.status}
                </span>
                <span className="shrink-0 text-muted-foreground tabular-nums">
                  {localTimestamp(event.timestampS, language)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function PreviewLogsTab({
  sender,
  language,
}: {
  sender: SimulatorSender;
  language: Language;
}) {
  const th = language === "th";
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-muted-foreground">
          {th
            ? "คำสั่งจำลองที่ส่งล่าสุด (สูงสุด 20 รายการ)"
            : "Recent Simulator Requests (up to 20)"}
        </span>
        {sender.logs.length > 0 && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={sender.clearLogs}
          >
            <Trash2 size={13} aria-hidden="true" />
            {th ? "ล้าง" : "Clear"}
          </Button>
        )}
      </div>
      {sender.logs.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border px-3 py-6 text-center text-xs text-muted-foreground">
          {th
            ? "ยังไม่มีคำสั่งที่ส่ง กดปุ่มทางขวาเพื่อดูผลลัพธ์จริง"
            : "No requests sent yet. Use the controls on the right."}
        </div>
      ) : (
        <ul className="m-0 flex max-h-96 list-none flex-col gap-2 overflow-y-auto p-0">
          {sender.logs.map((entry) => (
            <li
              key={entry.id}
              className={cn(
                "rounded-xl border p-2.5 text-xs",
                entry.ok
                  ? "border-fresh-border bg-fresh-surface/50 text-fresh-ink"
                  : "border-bad-border bg-bad-surface/70 text-bad-ink",
              )}
            >
              <div className="mb-1 flex flex-wrap items-center justify-between gap-1.5 font-mono font-semibold">
                <span>
                  {entry.status ?? "ERR"} POST {entry.endpoint}
                </span>
                <span className="font-sans text-xs opacity-80">
                  {localTimestamp(entry.timeS, language)}
                </span>
              </div>
              <pre className="m-0 max-h-28 overflow-auto font-mono text-xs break-words whitespace-pre-wrap">
                {entry.responseText}
              </pre>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
