import { useState } from "react";
import { ReadingTime } from "@/components/reading-time";
import { StatusAlert } from "@/components/status-alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { words } from "@/i18n/words";
import type { DoorEvent, Heartbeat, Language } from "@/lib/types";
import { useNow } from "@/lib/use-now";
import { summarizeDeviceHealth } from "./device-health";
import type { DeviceHealthSummary } from "./device-health";
import { DeviceRow } from "./DeviceRow";
import { DeviceUptime } from "./DeviceUptime";
import { DoorEventsSection } from "./DoorEventsSection";
import { FridgeSchematic } from "./FridgeSchematic";

function DevicesStatusBanner({
  summary,
  language,
}: {
  summary: DeviceHealthSummary;
  language: Language;
}) {
  const th = language === "th";
  if (summary.allOk) {
    return (
      <StatusAlert variant="success">
        {th
          ? "อุปกรณ์ทั้งหมดเชื่อมต่อและทำงานปกติ (3/3)"
          : "All 3 fridge devices are online and reporting normally."}
      </StatusAlert>
    );
  }
  const attentionCount = summary.nodes.length - summary.healthyCount;
  return (
    <StatusAlert variant="warning">
      {th
        ? `พบอุปกรณ์ที่รอตรวจสอบ ${attentionCount} รายการ`
        : `${attentionCount} device(s) need attention or haven't checked in yet.`}
    </StatusAlert>
  );
}

export function Devices({
  fridgeId,
  heartbeat,
  doorEvents,
  error,
  onRetryStatus,
  doorError,
  onRetryDoors,
  language,
  headingLevel = 1,
}: {
  fridgeId?: string;
  heartbeat: Heartbeat | null | undefined;
  doorEvents: DoorEvent[] | null;
  error: boolean;
  onRetryStatus?: () => void;
  doorError?: boolean;
  onRetryDoors?: () => void;
  language: Language;
  headingLevel?: 1 | 3;
}) {
  const now = useNow();
  const t = words[language];
  const resolvedHeartbeat = heartbeat ?? null;
  const summary = summarizeDeviceHealth(resolvedHeartbeat, now);
  const [expandedId, setExpandedId] = useState<string | null>();
  const Heading = headingLevel === 3 ? "h3" : "h1";

  const activeExpanded =
    expandedId === undefined
      ? (summary.firstDegradedId ?? summary.nodes[0]?.node.id ?? null)
      : expandedId;

  return (
    <section
      className="flex min-w-0 flex-col gap-4"
      aria-labelledby="device-title"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex min-w-0 flex-col gap-1">
          <Heading
            id="device-title"
            className="m-0 text-xl font-bold tracking-tight text-foreground sm:text-2xl"
          >
            {t.devices}
          </Heading>
          <p className="m-0 text-sm text-muted-foreground">{t.deviceIntro}</p>
        </div>
        {resolvedHeartbeat && (
          <p className="m-0 flex flex-wrap items-baseline gap-x-1.5 text-xs text-muted-foreground tabular-nums">
            <span>{t.lastReport}</span>
            <span className="font-semibold text-foreground">
              <ReadingTime
                timeS={resolvedHeartbeat.receivedS}
                now={now}
                language={language}
              />
            </span>
          </p>
        )}
      </div>

      {error && (
        <StatusAlert
          action={
            onRetryStatus && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onRetryStatus}
              >
                {language === "th" ? "ลองใหม่" : "Retry"}
              </Button>
            )
          }
        >
          {language === "th"
            ? "อัปเดตสถานะอุปกรณ์ไม่ได้"
            : "Could not refresh device status"}
        </StatusAlert>
      )}
      {heartbeat === undefined && !error && (
        <div className="grid gap-2">
          <output className="sr-only">{t.loading}</output>
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      )}
      {heartbeat !== undefined && (!error || heartbeat !== null) && (
        <>
          <DevicesStatusBanner summary={summary} language={language} />

          <div className="@container divide-y divide-border overflow-hidden rounded-xl border border-border bg-card shadow-xs">
            {summary.nodes.map((entry) => (
              <DeviceRow
                key={entry.node.id}
                entry={entry}
                language={language}
                expanded={activeExpanded === entry.node.id}
                onToggle={() =>
                  setExpandedId(
                    activeExpanded === entry.node.id ? null : entry.node.id,
                  )
                }
              />
            ))}
          </div>
          <details className="group rounded-xl border border-border bg-card px-3 py-2.5 shadow-xs sm:p-4">
            <summary className="-my-2 flex min-h-11 w-full cursor-pointer items-center text-sm font-semibold text-foreground select-none group-open:mb-0">
              {language === "th" ? "ดูผังตำแหน่งอุปกรณ์" : "View device placement"}
            </summary>
            <div className="pt-3">
              <FridgeSchematic
                summary={summary}
                selectedId={activeExpanded}
                onSelect={(id) =>
                  setExpandedId(activeExpanded === id ? null : id)
                }
                language={language}
              />
            </div>
          </details>
        </>
      )}

      {fridgeId && fridgeId !== "demo" && (
        <DeviceUptime fridgeId={fridgeId} language={language} />
      )}

      <DoorEventsSection
        fridgeId={fridgeId}
        doorEvents={doorEvents}
        error={doorError}
        onRetry={onRetryDoors}
        language={language}
        headingLevel={headingLevel === 3 ? 4 : 2}
      />
    </section>
  );
}
