import { Label } from "@/components/ui/label";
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
      className="grid min-w-0 grid-cols-1 gap-4 rounded-xl border border-border bg-card p-4 text-card-foreground shadow-xs sm:p-5"
      aria-label={th ? "ค่าจากเซนเซอร์" : "Sensor values"}
    >
      <div className="grid min-w-0 grid-cols-1 gap-4 lg:auto-cols-[minmax(0,1fr)] lg:grid-flow-col lg:gap-5 [&>*+*]:border-t [&>*+*]:border-border [&>*+*]:pt-4 lg:[&>*+*]:border-t-0 lg:[&>*+*]:border-l lg:[&>*+*]:pt-0 lg:[&>*+*]:pl-5">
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
      <div className="grid gap-1.5 border-t border-border pt-3 text-xs font-semibold text-muted-foreground">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Label
            htmlFor="chart-scrubber-range"
            className="text-xs font-semibold"
          >
            {th ? "เลือกเวลาที่ต้องการดู" : "Choose a reading"}
          </Label>
          <span className="tabular-nums">
            {resolvedIndex + 1} / {points.length}
          </span>
        </div>
        <div className="relative flex min-h-9 items-center">
          <div
            className="pointer-events-none absolute inset-x-0 h-1.5 overflow-hidden rounded-full bg-border"
            aria-hidden="true"
          >
            <div
              className="h-full rounded-full bg-leaf"
              style={{ width: `${pct}%` }}
            />
          </div>
          <input
            id="chart-scrubber-range"
            className="relative z-10 m-0 min-h-9 w-full cursor-pointer appearance-none bg-transparent disabled:cursor-default disabled:opacity-45 [&::-moz-range-thumb]:size-4.5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-card [&::-moz-range-thumb]:bg-primary [&::-moz-range-thumb]:shadow-sm [&::-moz-range-track]:h-1.5 [&::-moz-range-track]:bg-transparent [&::-webkit-slider-runnable-track]:h-1.5 [&::-webkit-slider-runnable-track]:bg-transparent [&::-webkit-slider-thumb]:-mt-1.5 [&::-webkit-slider-thumb]:size-4.5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-card [&::-webkit-slider-thumb]:bg-primary [&::-webkit-slider-thumb]:shadow-sm"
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
      <output data-slot="reading-selected" className="grid gap-2 tabular-nums">
        <time
          className="text-xs font-semibold text-muted-foreground"
          dateTime={new Date(selected.timeS * 1000).toISOString()}
        >
          {localTimestamp(selected.timeS, language)}
        </time>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-2">
          {series.map((entry) => {
            const rawVal = selected[entry.key];
            const formattedVal =
              rawVal !== null ? `${rawVal} ${entry.unit}` : "—";
            return (
              <div
                key={entry.key}
                className="flex items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2.5"
              >
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                  <span
                    className="size-2 shrink-0 rounded-full"
                    style={{ background: entry.color }}
                    aria-hidden="true"
                  />
                  {readoutMetricName(entry, language)}:{" "}
                </span>
                <strong className="text-sm font-bold whitespace-nowrap text-foreground">
                  {formattedVal}
                </strong>
              </div>
            );
          })}
        </div>
      </output>
    </section>
  );
}
