import type { CSSProperties } from "react";
import { SegmentedControl } from "@/components/ui/segmented-control";
import type { Language } from "@/lib/types";
import { CHART_PERIODS, readoutMetricName } from "./chart-helpers";
import { CHART_SERIES, type ChartRange, type SeriesKey } from "./kpi-selectors";

export function ChartFilterControls({
  language,
  metrics,
  onToggleMetric,
  range,
  onChangeRange,
  nodes,
  activeNode,
  onChangeNode,
}: {
  language: Language;
  metrics: SeriesKey[];
  onToggleMetric: (key: SeriesKey) => void;
  range: ChartRange;
  onChangeRange: (next: ChartRange) => void;
  nodes: string[];
  activeNode: string | undefined;
  onChangeNode: (id: string) => void;
}) {
  const th = language === "th";

  return (
    <div className="chart-toolbar">
      <fieldset className="chart-filter-group">
        <legend className="chart-filter-label">
          {th ? "ค่าที่แสดง" : "Metrics"}
        </legend>
        <div className="metric-pills">
          {CHART_SERIES.map((entry) => {
            const active = metrics.includes(entry.key);
            const lastActive = active && metrics.length <= 1;
            return (
              <label
                key={entry.key}
                className="metric-pill"
                data-active={active ? "true" : "false"}
                data-locked={lastActive ? "true" : "false"}
                title={
                  lastActive
                    ? th
                      ? "ต้องแสดงอย่างน้อย 1 ค่า"
                      : "Keep at least 1 metric visible"
                    : undefined
                }
                style={
                  {
                    "--series-color": entry.color,
                    "--series-text": entry.textColor,
                  } as CSSProperties
                }
              >
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={active}
                  disabled={lastActive}
                  onChange={() => onToggleMetric(entry.key)}
                />
                <span className="metric-dot" aria-hidden="true" />
                <span>{readoutMetricName(entry, language)}</span>
              </label>
            );
          })}
        </div>
      </fieldset>
      <div className="chart-filter-group">
        <span className="chart-filter-label" id="chart-period-label">
          {th ? "ช่วงเวลา" : "Time range"}
        </span>
        <SegmentedControl
          ariaLabel={th ? "ช่วงเวลา" : "Time range"}
          options={CHART_PERIODS.map(
            ([key, fullTh, fullEn, shortTh, shortEn]) => ({
              value: key,
              label: th ? fullTh : fullEn,
              shortLabel: th ? shortTh : shortEn,
              ariaLabel: th ? shortTh : shortEn,
            }),
          )}
          value={range}
          onChange={onChangeRange}
        />
      </div>
      {nodes.length > 0 && (
        <div className="chart-filter-group">
          <label className="chart-filter-label" htmlFor="chart-sensor-select">
            {th ? "เซนเซอร์" : "Sensor"}
          </label>
          <select
            id="chart-sensor-select"
            className="chart-sensor-select"
            value={activeNode ?? ""}
            onChange={(event) => onChangeNode(event.target.value)}
          >
            <option value="">{th ? "อัตโนมัติ" : "Automatic"}</option>
            {nodes.map((id) => (
              <option key={id} value={id}>
                {id}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
}
