import type { CSSProperties } from "react";
import { localTimestamp } from "@/lib/format";
import type { Language, Sample } from "@/lib/types";
import { readoutMetricName, type ChartSeriesConfig } from "./chart-helpers";
import { SensorPlot } from "./SensorPlot";

export function ChartPlotPanel({
  series,
  points,
  selected,
  selectedIndex,
  language,
  axisTime,
  onSelectTime,
}: {
  series: ChartSeriesConfig[];
  points: Sample[];
  selected: Sample;
  selectedIndex: number;
  language: Language;
  axisTime: Intl.DateTimeFormat;
  onSelectTime: (timeS: number | null) => void;
}) {
  const th = language === "th";
  const resolvedIndex =
    selectedIndex === -1 ? points.length - 1 : selectedIndex;
  const pct =
    points.length > 1
      ? Math.round((resolvedIndex / (points.length - 1)) * 100)
      : 100;
  return (
    <section
      className="panel sensor-plot"
      aria-label={th ? "ค่าจากเซนเซอร์" : "Sensor values"}
    >
      <div className="sensor-series-list">
        {series.map((item) => (
          <SensorPlot
            key={item.key}
            series={item}
            points={points}
            language={language}
            axisTime={axisTime}
            height={series.length > 1 ? 185 : 240}
            readingTime={selectedIndex >= 0 ? selected.timeS : null}
          />
        ))}
      </div>
      <div className="chart-scrubber">
        <div className="chart-scrubber-head">
          <label htmlFor="chart-scrubber-range">
            {th ? "เลือกเวลาที่ต้องการดู" : "Choose a reading"}
          </label>
          <span className="num">
            {resolvedIndex + 1} / {points.length}
          </span>
        </div>
        <div
          className="scrubber-track-wrap"
          style={{ "--scrubber-pct": `${pct}%` } as CSSProperties}
        >
          <input
            id="chart-scrubber-range"
            className="scrubber-range"
            type="range"
            min={0}
            max={points.length - 1}
            value={resolvedIndex}
            disabled={points.length === 1}
            aria-valuetext={localTimestamp(selected.timeS, language)}
            onChange={(event) =>
              onSelectTime(points[Number(event.target.value)]?.timeS ?? null)
            }
          />
        </div>
      </div>
      <output className="reading-selected">
        <time
          className="reading-stat-time"
          dateTime={new Date(selected.timeS * 1000).toISOString()}
        >
          {localTimestamp(selected.timeS, language)}
        </time>
        <div className="reading-stat-grid">
          {series.map((entry) => (
            <div key={entry.key} className="reading-stat-card">
              <span className="reading-stat-name">
                <span
                  className="reading-stat-dot"
                  style={{ background: entry.color }}
                  aria-hidden="true"
                />
                {readoutMetricName(entry, language)}:{" "}
              </span>
              <strong className="reading-stat-val">
                {selected[entry.key] ?? "—"} {entry.unit}
              </strong>
            </div>
          ))}
        </div>
      </output>
    </section>
  );
}
