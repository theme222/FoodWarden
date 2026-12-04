import { ChevronDown, DoorClosed, Sun, Thermometer, Wind } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { ReadingTime } from "@/components/reading-time";
import { Button } from "@/components/ui/button";
import { words } from "@/i18n/words";
import { FRIDGE_SENSOR_STALE_S } from "@/lib/node-contact";
import type { DoorEvent, Language, Sample } from "@/lib/types";
import { cn } from "@/lib/utils";
import { deriveKpiSummary, LIGHT_OPEN_LDR } from "./kpi-selectors";

const icons = {
  temperature: Thermometer,
  voc: Wind,
  light: Sun,
  door: DoorClosed,
};

export function Metrics({
  latest,
  now,
  language,
  failed,
  onRetry,
  fridgeId,
  doorEvents = [],
}: {
  latest: Sample | null;
  now: number;
  language: Language;
  failed: boolean;
  onRetry?: () => void;
  fridgeId?: string;
  doorEvents?: DoorEvent[];
}) {
  const th = language === "th";
  const t = words[language];
  const [mobileExpanded, setMobileExpanded] = useState(false);
  const tiles = deriveKpiSummary(latest, doorEvents, now, language);
  const tempTile = tiles.find((tile) => tile.id === "temperature");
  const vocTile = tiles.find((tile) => tile.id === "voc");
  const doorTile = tiles.find((tile) => tile.id === "door");
  const labels = {
    temperature: t.temperature,
    voc: t.voc,
    light: t.light,
    door: th ? "ประตูล่าสุด" : "Last door event",
  };
  const base = "/fridges/" + encodeURIComponent(fridgeId ?? "");
  const isStale = latest ? now - latest.timeS > FRIDGE_SENSOR_STALE_S : false;

  const lightVerdict =
    latest?.light == null
      ? (tiles.find((tile) => tile.id === "light")?.verdict ?? "")
      : latest.light > LIGHT_OPEN_LDR
        ? th
          ? "เปิดประตูอยู่"
          : "Door open"
        : th
          ? "ภายในมืด"
          : "Dark inside";

  const activeAlerts = [
    tempTile?.alert ? tempTile.verdict : null,
    vocTile?.alert ? vocTile.verdict : null,
    doorTile?.alert ? `${labels.door}: ${doorTile.reading}` : null,
  ].filter((item): item is string => Boolean(item));

  const hasCompactAlert = activeAlerts.length > 0;
  const tempText =
    tempTile && tempTile.reading !== "—"
      ? `${tempTile.reading} ${tempTile.unit}`
      : th
        ? "รออุณหภูมิ"
        : "No temp";
  const compactStatusText = hasCompactAlert
    ? activeAlerts.join(" · ")
    : latest?.light != null && latest.light > LIGHT_OPEN_LDR
      ? lightVerdict
      : tempTile?.verdict;

  return (
    <section
      className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 text-card-foreground shadow-xs sm:p-5"
      data-mobile-expanded={mobileExpanded ? "true" : "false"}
      aria-label={th ? "ข้อมูลล่าสุด" : "Latest readings"}
    >
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="m-0 text-sm font-bold tracking-tight text-foreground">
            {th ? "ข้อมูลล่าสุด" : "Latest readings"}
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <p className="m-0 text-xs text-muted-foreground">
              {latest ? (
                <>
                  {isStale && `${t.lastUpdated} · `}
                  <ReadingTime
                    timeS={latest.timeS}
                    now={now}
                    language={language}
                  />
                  {failed && (
                    <span className="font-medium text-bad-ink">
                      {" "}
                      · {t.failed}
                    </span>
                  )}
                </>
              ) : failed ? (
                <span className="font-medium text-bad-ink">{t.failed}</span>
              ) : (
                t.waitingReadings
              )}
            </p>
            {failed && onRetry && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onRetry}
              >
                {th ? "ลองโหลดค่าล่าสุด" : "Retry latest readings"}
              </Button>
            )}
          </div>
        </div>
        <button
          type="button"
          data-alert={hasCompactAlert ? "true" : undefined}
          className={cn(
            "flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-sm font-medium transition-colors md:hidden",
            hasCompactAlert
              ? "border-destructive/30 bg-bad-surface text-bad-ink hover:bg-bad-soft"
              : "border-border bg-muted/40 text-foreground hover:bg-muted/70",
          )}
          aria-expanded={mobileExpanded}
          aria-controls="sensor-metrics-grid"
          onClick={() => setMobileExpanded((prev) => !prev)}
        >
          <span className="min-w-0 flex-1 py-0.5 leading-normal break-words">
            <span className="font-semibold tabular-nums">{tempText}</span>
            {compactStatusText && (
              <>
                {" · "}
                <span
                  className={
                    hasCompactAlert
                      ? "font-semibold text-bad-ink"
                      : "text-muted-foreground"
                  }
                >
                  {compactStatusText}
                </span>
              </>
            )}
          </span>
          <ChevronDown
            size={18}
            aria-hidden="true"
            className={cn(
              "shrink-0 text-muted-foreground transition-transform duration-150",
              mobileExpanded && "rotate-180",
            )}
          />
        </button>
      </div>
      <ul
        id="sensor-metrics-grid"
        className={cn(
          "m-0 list-none grid-cols-1 gap-2.5 p-0 min-[360px]:grid-cols-2 md:grid-cols-4",
          mobileExpanded ? "grid" : "hidden md:grid",
        )}
      >
        {tiles.map((tile) => {
          const Icon = icons[tile.id];
          const tileLightVerdict =
            latest?.light == null
              ? tile.verdict
              : latest.light > LIGHT_OPEN_LDR
                ? th
                  ? "ตรวจพบแสง"
                  : "Light detected"
                : th
                  ? "ภายในมืด"
                  : "Dark inside";
          const humanVerdict =
            tile.id === "light" ? tileLightVerdict : tile.verdict;
          const rawValue =
            tile.reading === "—" ? "—" : `${tile.reading} ${tile.unit}`;

          const content = (
            <>
              <span className="flex min-w-0 items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <Icon size={16} className="shrink-0" aria-hidden="true" />
                <span className="min-w-0 break-words">{labels[tile.id]}</span>
              </span>
              {tile.id === "door" ? (
                doorEvents[0] ? (
                  <>
                    <strong
                      className={cn(
                        "min-w-0 text-base font-bold tracking-tight break-words sm:text-lg",
                        tile.alert ? "text-bad-ink" : "text-foreground",
                      )}
                    >
                      {t[`door_${doorEvents[0].status}`]}
                    </strong>
                    <span className="min-w-0 text-xs break-words text-muted-foreground">
                      <ReadingTime
                        timeS={doorEvents[0].timestampS}
                        now={now}
                        language={language}
                      />
                    </span>
                  </>
                ) : (
                  <span className="min-w-0 text-xs break-words text-muted-foreground">
                    {t.emptyDoorEvents}
                  </span>
                )
              ) : tile.id === "temperature" || tile.reading === "—" ? (
                <>
                  <strong className="text-base font-bold tracking-tight whitespace-nowrap text-foreground tabular-nums sm:text-lg">
                    {rawValue}
                  </strong>
                  <span
                    className={cn(
                      "min-w-0 text-xs break-words",
                      tile.alert
                        ? "font-semibold text-bad-ink"
                        : "text-muted-foreground",
                    )}
                  >
                    {humanVerdict}
                  </span>
                </>
              ) : (
                <>
                  <strong
                    className={cn(
                      "min-w-0 text-base font-bold tracking-tight break-words sm:text-lg",
                      tile.alert ? "text-bad-ink" : "text-foreground",
                    )}
                  >
                    {humanVerdict}
                  </strong>
                  <span className="min-w-0 text-xs break-words text-muted-foreground tabular-nums">
                    {rawValue}
                  </span>
                </>
              )}
            </>
          );
          const target =
            tile.id === "door"
              ? base + "/monitoring/history?kind=door"
              : base + "/monitoring?metric=" + tile.id;
          const tileClassName = cn(
            "flex h-full min-w-0 flex-col gap-1 rounded-lg border p-3 text-foreground no-underline transition-colors",
            tile.alert
              ? "border-destructive/30 bg-bad-surface/50 hover:bg-bad-soft/60"
              : "border-border/80 bg-background/70 hover:border-primary/35 hover:bg-muted/40",
          );
          return (
            <li key={tile.id} className="min-w-0">
              {fridgeId ? (
                <Link to={target} className={tileClassName}>
                  {content}
                </Link>
              ) : (
                <div className={tileClassName}>{content}</div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
