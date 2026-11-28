import { ChevronDown, DoorClosed, Sun, Thermometer, Wind } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { ReadingTime } from "@/components/reading-time";
import { words } from "@/i18n/words";
import { FRIDGE_SENSOR_STALE_S } from "@/lib/node-contact";
import type { DoorEvent, Language, Sample } from "@/lib/types";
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
      className="sensor-summary"
      data-mobile-expanded={mobileExpanded ? "true" : "false"}
      aria-label={th ? "ข้อมูลล่าสุด" : "Latest readings"}
    >
      <div className="sensor-summary-heading">
        <div className="sensor-summary-title-row">
          <h2>{th ? "ข้อมูลล่าสุด" : "Latest readings"}</h2>
          <p className="small">
            {latest ? (
              <>
                {isStale && `${t.lastUpdated} · `}
                <ReadingTime
                  timeS={latest.timeS}
                  now={now}
                  language={language}
                />
              </>
            ) : failed ? (
              t.failed
            ) : (
              t.waitingReadings
            )}
          </p>
        </div>
        <div className="sensor-summary-actions">
          {failed && onRetry && (
            <button type="button" className="btn sm" onClick={onRetry}>
              {th ? "ลองโหลดค่าล่าสุด" : "Retry latest readings"}
            </button>
          )}
          <button
            type="button"
            className={
              hasCompactAlert
                ? "sensor-toggle sensor-toggle-alert"
                : "sensor-toggle"
            }
            aria-expanded={mobileExpanded}
            aria-controls="sensor-metrics-grid"
            onClick={() => setMobileExpanded((prev) => !prev)}
          >
            <span className="sensor-compact-strip">
              <span>{tempText}</span>
              {compactStatusText && (
                <>
                  {" · "}
                  <span
                    className={
                      hasCompactAlert ? "sensor-metric-alert" : undefined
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
              className="sensor-toggle-chevron"
            />
          </button>
        </div>
      </div>
      <ul id="sensor-metrics-grid" className="sensor-metrics">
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
              <span className="sensor-metric-label">
                <Icon size={17} aria-hidden="true" />
                {labels[tile.id]}
              </span>
              {tile.id === "door" ? (
                doorEvents[0] ? (
                  <>
                    <strong
                      className={tile.alert ? "sensor-metric-alert" : undefined}
                    >
                      {t[`door_${doorEvents[0].status}`]}
                    </strong>
                    <span className="small">
                      <ReadingTime
                        timeS={doorEvents[0].timestampS}
                        now={now}
                        language={language}
                      />
                    </span>
                  </>
                ) : (
                  <span className="small">{t.emptyDoorEvents}</span>
                )
              ) : tile.id === "temperature" ? (
                <>
                  <strong>{rawValue}</strong>
                  <span
                    className={tile.alert ? "sensor-metric-alert" : "small"}
                  >
                    {humanVerdict}
                  </span>
                </>
              ) : (
                <>
                  <strong
                    className={tile.alert ? "sensor-metric-alert" : undefined}
                  >
                    {humanVerdict}
                  </strong>
                  <span className="small num">{rawValue}</span>
                </>
              )}
            </>
          );
          const target =
            tile.id === "door"
              ? base + "/monitoring/history?kind=door"
              : base + "/monitoring?metric=" + tile.id;
          return (
            <li key={tile.id}>
              {fridgeId ? (
                <Link to={target}>{content}</Link>
              ) : (
                <div>{content}</div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
