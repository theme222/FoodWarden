import { ChevronRight, Network, RotateCcw } from "lucide-react";
import { useEffect } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { StatusAlert } from "@/components/status-alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { summarizeDeviceHealth } from "@/features/devices/device-health";
import { FoodDetail } from "@/features/inventory/FoodDetail";
import { Inventory } from "@/features/inventory/Inventory";
import { deriveTelemetryAlerts } from "@/features/monitoring/kpi-selectors";
import { Metrics } from "@/features/monitoring/Metrics";
import { words } from "@/i18n/words";
import { FRIDGE_SENSOR_STALE_S } from "@/lib/node-contact";
import type { Fridge, Language } from "@/lib/types";
import { useNow } from "@/lib/use-now";
import type { FridgeRoomState } from "./useFridgeRoom";

function TelemetryAlerts({
  room,
  language,
  now,
}: {
  room: FridgeRoomState;
  language: Language;
  now: number;
}) {
  const th = language === "th";
  if (!room.latest || now - room.latest.timeS > FRIDGE_SENSOR_STALE_S)
    return null;
  const alerts = deriveTelemetryAlerts(room.latest);

  return (
    <>
      {alerts.length > 0 && (
        <StatusAlert variant="warning">
          {alerts.includes("warm") &&
            (th
              ? "ตู้เย็นร้อนเกินเกณฑ์ ตรวจว่าประตูปิดสนิท"
              : "High temperature. Check that the door is shut.")}
          {alerts.length > 1 && " "}
          {alerts.includes("spoil") &&
            (th
              ? "พบกลิ่นผิดปกติ ลองตรวจอาหารในตู้"
              : "Unusual odor detected. Check the food in the fridge.")}
        </StatusAlert>
      )}
    </>
  );
}

function DeviceHealthBar({
  base,
  room,
  now,
  language,
}: {
  base: string;
  room: FridgeRoomState;
  now: number;
  language: Language;
}) {
  const th = language === "th";
  const deviceSummary = summarizeDeviceHealth(room.heartbeat ?? null, now);
  const dotTone = deviceSummary.allOk
    ? "bg-fresh"
    : deviceSummary.degradedNodeIds.length > 0
      ? "bg-soon"
      : "bg-muted-foreground/45";
  const text = !room.heartbeat
    ? th
      ? "ยังไม่มีสถานะอุปกรณ์"
      : "Device status unavailable"
    : deviceSummary.allOk
      ? th
        ? "อุปกรณ์ตู้เย็นออนไลน์ครบ 3 ตัว"
        : "All 3 fridge devices online"
      : th
        ? `สถานะอุปกรณ์: ออนไลน์ ${deviceSummary.healthyCount}/3`
        : `Devices: ${deviceSummary.healthyCount}/3 online`;

  return (
    <Link
      to={`${base}/devices`}
      className="flex min-h-11 items-center gap-2.5 rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-medium text-foreground no-underline shadow-xs transition-colors hover:border-border/80 hover:bg-muted/40"
    >
      <span
        className={cn("size-2.5 shrink-0 rounded-full", dotTone)}
        aria-hidden="true"
      />
      <Network
        size={18}
        className="shrink-0 text-muted-foreground"
        aria-hidden="true"
      />
      <span className="min-w-0 flex-1 py-0.5 leading-normal break-words">
        {text}
      </span>
      <ChevronRight
        size={16}
        className="shrink-0 text-muted-foreground"
        aria-hidden="true"
      />
    </Link>
  );
}

export function Dashboard({
  fridge,
  hasMultipleFridges = false,
  room,
  language,
}: {
  fridge: Fridge;
  hasMultipleFridges?: boolean;
  room: FridgeRoomState;
  language: Language;
}) {
  const th = language === "th";
  const now = useNow();
  const t = words[language];
  const base = `/fridges/${encodeURIComponent(fridge.id)}`;
  const { hash, search } = useLocation();
  const loaded = room.inventory !== null;
  useEffect(() => {
    if (hash !== "#inventory" || !loaded) return;
    document.getElementById("inventory")?.scrollIntoView();
    document.getElementById("food-title")?.focus({ preventScroll: true });
  }, [hash, search, loaded]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <h1 className="m-0 text-xl font-bold tracking-tight text-foreground sm:text-2xl">
          {hasMultipleFridges ? t.fridgeOverview : fridge.name}
        </h1>
      </div>

      <TelemetryAlerts room={room} language={language} now={now} />

      <Metrics
        latest={room.latest}
        now={now}
        language={language}
        failed={room.errors.readings}
        onRetry={room.reloadReadings}
        fridgeId={fridge.id}
        doorEvents={room.doorEvents ?? []}
      />

      <DeviceHealthBar base={base} room={room} now={now} language={language} />

      {room.errors.inventory && (
        <StatusAlert
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={room.reloadInventory}
            >
              <RotateCcw size={15} aria-hidden="true" />
              {th ? "ลองใหม่" : "Retry"}
            </Button>
          }
        >
          {th ? "อัปเดตรายการอาหารไม่ได้" : "Could not refresh inventory"}
        </StatusAlert>
      )}
      {room.inventory ? (
        <Inventory
          fridgeId={fridge.id}
          items={room.inventory}
          onChanged={room.reloadInventory}
          language={language}
        />
      ) : !room.errors.inventory ? (
        <div className="grid gap-2">
          <output className="sr-only">{t.loading}</output>
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : null}
    </div>
  );
}

export function ItemPage({
  fridge,
  room,
  language,
}: {
  fridge: Fridge;
  room: FridgeRoomState;
  language: Language;
}) {
  const { itemId = "" } = useParams();
  const t = words[language];
  if (!room.inventory && room.errors.inventory) {
    return (
      <StatusAlert
        action={
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={room.reloadInventory}
          >
            {language === "th" ? "ลองใหม่" : "Retry"}
          </Button>
        }
      >
        {t.failed}
      </StatusAlert>
    );
  }
  if (!room.inventory) {
    return (
      <div className="grid gap-3">
        <output className="sr-only">{t.loading}</output>
        <Skeleton className="h-44 w-full" />
        <Skeleton className="h-28 w-full" />
      </div>
    );
  }
  return (
    <FoodDetail
      itemId={itemId}
      items={room.inventory}
      fridgeId={fridge.id}
      language={language}
      onChanged={room.reloadInventory}
    />
  );
}
