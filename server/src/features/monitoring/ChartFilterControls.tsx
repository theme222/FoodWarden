import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { SegmentedControl } from "@/components/ui/segmented-control";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Language } from "@/lib/types";
import { cn } from "@/lib/utils";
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
    <Card
      size="compact"
      className="grid grid-cols-1 lg:grid-cols-[auto_auto_minmax(140px,auto)] lg:items-end lg:justify-between"
    >
      <fieldset className="m-0 flex min-w-0 flex-col items-start gap-1.5 border-0 p-0">
        <legend className="text-xs font-semibold text-muted-foreground">
          {th ? "ค่าที่แสดง" : "Metrics"}
        </legend>
        <div className="flex flex-wrap items-center gap-2">
          {CHART_SERIES.map((entry) => {
            const active = metrics.includes(entry.key);
            const lastActive = active && metrics.length <= 1;
            return (
              <label
                key={entry.key}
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
                  active
                    ? {
                        borderColor: entry.color,
                        boxShadow: `0 0 0 1px ${entry.color}`,
                      }
                    : undefined
                }
                className={cn(
                  "inline-flex h-10 items-center gap-2 rounded-lg border px-3 text-sm font-semibold transition-colors select-none focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring max-md:h-11",
                  lastActive ? "cursor-default" : "cursor-pointer",
                  active
                    ? "bg-card text-foreground"
                    : "border-border bg-muted/40 text-muted-foreground hover:border-border/80 hover:text-foreground",
                )}
              >
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={active}
                  disabled={lastActive}
                  onChange={() => onToggleMetric(entry.key)}
                />
                <span
                  className="size-2.5 shrink-0 rounded-full bg-muted-foreground/45"
                  style={active ? { background: entry.color } : undefined}
                  aria-hidden="true"
                />
                <span>{readoutMetricName(entry, language)}</span>
              </label>
            );
          })}
        </div>
      </fieldset>
      <div className="flex min-w-0 flex-col items-start gap-1.5">
        <span
          className="text-xs font-semibold text-muted-foreground"
          id="chart-period-label"
        >
          {th ? "ช่วงเวลา" : "Time range"}
        </span>
        <SegmentedControl
          ariaLabel={th ? "ช่วงเวลา" : "Time range"}
          className="overflow-x-auto"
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
        <div className="flex min-w-0 flex-col items-start gap-1.5">
          <Label
            className="text-xs font-semibold text-muted-foreground"
            htmlFor="chart-sensor-select"
          >
            {th ? "เซนเซอร์" : "Sensor"}
          </Label>
          <Select
            value={activeNode ?? "__auto__"}
            onValueChange={(next) =>
              onChangeNode(!next || next === "__auto__" ? "" : next)
            }
          >
            <SelectTrigger
              id="chart-sensor-select"
              aria-label={th ? "เซนเซอร์" : "Sensor"}
              className="min-w-30 justify-between"
            >
              <SelectValue>
                {activeNode || (th ? "อัตโนมัติ" : "Automatic")}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__auto__">
                {th ? "อัตโนมัติ" : "Automatic"}
              </SelectItem>
              {nodes.map((id) => (
                <SelectItem key={id} value={id}>
                  {id}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
    </Card>
  );
}
