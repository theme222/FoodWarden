import { BarChart3, DoorOpen } from "lucide-react";
import { useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import useSWR from "swr";
import { useNow } from "./data";
import { SegmentedControl } from "./components/segmented-control";
import { StatusAlert } from "./components/status-alert";
import { Skeleton } from "./components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "./components/ui/table";
import { getJson, swrOptions } from "./lib/api";
import { localTimestamp, readBucket } from "./model";
import type { Language, Sample } from "./model";
import { CHART_SERIES, toggleSeriesSafely } from "./state/dashboard-machine";
import type { ChartRange, SeriesKey } from "./state/dashboard-machine";

const ranges = { "1h": 3600, "24h": 86400, "7d": 604800, "30d": 2592000 };
const periods = [
  ["1h", "1 ชั่วโมง", "1 hour", "1 ชม.", "1h"],
  ["24h", "24 ชั่วโมง", "24 hours", "24 ชม.", "24h"],
  ["7d", "7 วัน", "7 days", "7 วัน", "7d"],
  ["30d", "30 วัน", "30 days", "30 วัน", "30d"],
] as const;
const PAGE_SIZE = 10;
type Series = (typeof CHART_SERIES)[number];
type AxisTickMode = "time" | "dateTime" | "date";

const AXIS_TIME_FORMATTERS: Record<
  Language,
  Record<AxisTickMode, Intl.DateTimeFormat>
> = {
  th: {
    time: new Intl.DateTimeFormat("th-TH", {
      timeZone: "Asia/Bangkok",
      hour: "2-digit",
      minute: "2-digit",
    }),
    dateTime: new Intl.DateTimeFormat("th-TH", {
      timeZone: "Asia/Bangkok",
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }),
    date: new Intl.DateTimeFormat("th-TH", {
      timeZone: "Asia/Bangkok",
      day: "numeric",
      month: "short",
    }),
  },
  en: {
    time: new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Bangkok",
      hour: "2-digit",
      minute: "2-digit",
    }),
    dateTime: new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Bangkok",
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }),
    date: new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Bangkok",
      day: "numeric",
      month: "short",
    }),
  },
};

function selectAxisTimeFormatter(
  language: Language,
  plottedSeconds: number,
): Intl.DateTimeFormat {
  const mode: AxisTickMode =
    plottedSeconds <= ranges["24h"]
      ? "time"
      : plottedSeconds < ranges["7d"]
        ? "dateTime"
        : "date";
  return AXIS_TIME_FORMATTERS[language][mode];
}

function mergeTelemetryWithLatest(
  saved: Sample[],
  latest: Sample | null,
  minTimeS: number,
): Sample[] {
  if (!latest || latest.timeS < minTimeS) return saved;
  return [
    ...saved.filter(
      (sample) =>
        sample.timeS !== latest.timeS || sample.nodeId !== latest.nodeId,
    ),
    latest,
  ].sort((a, b) => a.timeS - b.timeS);
}

function readoutMetricName(series: Series, language: Language): string {
  if (language === "en") return series.en;
  return series.key === "voc" ? "คุณภาพอากาศ" : series.th;
}

function ReadingTable({
  points,
  language,
  series,
}: {
  points: Sample[];
  language: Language;
  series: Series[];
}) {
  const [page, setPage] = useState(0);
  const th = language === "th";
  const pages = Math.ceil(points.length / PAGE_SIZE);
  const current = Math.min(page, pages - 1);
  const end = points.length - current * PAGE_SIZE;
  const rows = points.slice(Math.max(0, end - PAGE_SIZE), end).reverse();

  return (
    <details className="history-readings">
      <summary>
        {th ? "ตารางค่าที่วัดได้" : "Readings table"} ({points.length})
      </summary>
      <div className="chart-table-scroll">
        <Table
          className="history-table chart-reading-table"
          scrollLabel={th ? "ตารางค่าที่วัดได้" : "Readings table"}
        >
          <TableHeader>
            <TableRow>
              <TableHead scope="col">
                {th ? "เวลา (ไทย)" : "Time (Bangkok)"}
              </TableHead>
              {series.map((entry) => (
                <TableHead key={entry.key} scope="col">
                  {entry.key === "voc"
                    ? "VOC"
                    : `${readoutMetricName(entry, language)} (${entry.unit})`}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.timeS}>
                <TableCell>{localTimestamp(row.timeS, language)}</TableCell>
                {series.map(({ key }) => (
                  <TableCell key={key}>{row[key] ?? "—"}</TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {pages > 1 && (
        <div className="history-pagination">
          <button
            type="button"
            className="btn sm min-h-11 sm:min-h-9"
            disabled={current === 0}
            onClick={() => setPage(current - 1)}
          >
            {th ? "ใหม่กว่า" : "Newer"}
          </button>
          <output>
            {current + 1} / {pages}
          </output>
          <button
            type="button"
            className="btn sm min-h-11 sm:min-h-9"
            disabled={current + 1 >= pages}
            onClick={() => setPage(current + 1)}
          >
            {th ? "เก่ากว่า" : "Older"}
          </button>
        </div>
      )}
    </details>
  );
}

function SensorPlot({
  series,
  points,
  language,
  axisTime,
  height,
  readingTime,
}: {
  series: Series;
  points: Sample[];
  language: Language;
  axisTime: Intl.DateTimeFormat;
  height: number;
  readingTime: number | null;
}) {
  const th = language === "th";
  const metric = series.key;
  const label = readoutMetricName(series, language);
  const gradId = `chart-grad-${metric}`;
  const valueCount = points.filter((point) => point[metric] !== null).length;
  return (
    <div className="sensor-series">
      <div className="flex items-center justify-between gap-2">
        <h2>
          {metric === "voc" ? `${label} (VOC)` : `${label} (${series.unit})`}
        </h2>
      </div>
      {valueCount > 0 ? (
        <ResponsiveContainer width="100%" height={height} minWidth={0}>
          <AreaChart
            data={points}
            margin={{ right: 16, top: 14, bottom: 4, left: 0 }}
          >
            <defs>
              <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={series.color} stopOpacity={0.24} />
                <stop
                  offset="95%"
                  stopColor={series.color}
                  stopOpacity={0.01}
                />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="timeS"
              type="number"
              domain={["dataMin", "dataMax"]}
              padding={{ left: 16, right: 16 }}
              tickFormatter={(time: number) => axisTime.format(time * 1000)}
              minTickGap={36}
            />
            <YAxis
              width={48}
              domain={[
                (min: number) => Math.min(min, series.limit),
                (max: number) => Math.max(max, series.limit),
              ]}
            />
            <ReferenceLine
              y={series.limit}
              stroke="var(--muted-ink)"
              strokeDasharray="4 4"
            />
            {readingTime !== null && (
              <ReferenceLine x={readingTime} stroke="var(--control-border)" />
            )}
            <Tooltip
              labelFormatter={(time) => localTimestamp(Number(time), language)}
            />
            <Area
              type="monotone"
              dataKey={metric}
              name={label}
              unit={" " + series.unit}
              stroke={series.textColor}
              strokeWidth={2.25}
              fill={`url(#${gradId})`}
              dot={
                valueCount <= 12
                  ? {
                      r: 3.5,
                      strokeWidth: 2,
                      stroke: series.textColor,
                      fill: "var(--surface)",
                    }
                  : false
              }
              activeDot={{ r: 5 }}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      ) : (
        <p className="small">
          {th
            ? "เซนเซอร์ไม่ได้ส่งค่านี้ในช่วงที่เลือก"
            : "No values for this metric in the selected period."}
        </p>
      )}
      {valueCount > 0 && (
        <p className="small">
          {th ? "เส้นประแสดงเกณฑ์" : "Dashed line shows the threshold"} (
          {series.limit} {series.unit})
        </p>
      )}
    </div>
  );
}

type ChartsProps = {
  fridgeId: string;
  language: Language;
  latest: Sample | null;
};

export function Charts(props: ChartsProps) {
  const [params] = useSearchParams();
  const linkedMetric = CHART_SERIES.find(
    ({ key }) => key === params.get("metric"),
  );
  const initialMetric = linkedMetric?.key ?? "temperature";
  return (
    <ChartContents
      key={props.fridgeId + "/" + initialMetric}
      initialMetric={initialMetric}
      {...props}
    />
  );
}

function ChartFilterControls({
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
          options={periods.map(([key, fullTh, fullEn, shortTh, shortEn]) => ({
            value: key,
            label: th ? fullTh : fullEn,
            shortLabel: th ? shortTh : shortEn,
            ariaLabel: th ? shortTh : shortEn,
          }))}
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

function ChartPlotPanel({
  series,
  points,
  selected,
  selectedIndex,
  language,
  axisTime,
  onSelectTime,
}: {
  series: Series[];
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

function ChartResultsView({
  series,
  points,
  selected,
  selectedIndex,
  language,
  axisTime,
  range,
  activeNode,
  hasError,
  isLoading,
  onSelectTime,
  onChangeRange,
}: {
  series: Series[];
  points: Sample[];
  selected: Sample | undefined;
  selectedIndex: number;
  language: Language;
  axisTime: Intl.DateTimeFormat;
  range: ChartRange;
  activeNode: string | undefined;
  hasError: boolean;
  isLoading: boolean;
  onSelectTime: (timeS: number | null) => void;
  onChangeRange: (nextRange: ChartRange) => void;
}) {
  const th = language === "th";
  if (!series.length) {
    return (
      <div className="empty-state">
        <span className="empty-state-icon" aria-hidden="true">
          <BarChart3 size={20} />
        </span>
        <p>
          {th
            ? "เลือกค่าที่ต้องการแสดงบนกราฟ"
            : "Select metrics to show on the chart."}
        </p>
      </div>
    );
  }
  if (!selected) {
    if (hasError || isLoading) return null;
    return (
      <div className="empty-state">
        <span className="empty-state-icon" aria-hidden="true">
          <BarChart3 size={20} />
        </span>
        <p>
          {th
            ? "ยังไม่มีข้อมูลจากเซนเซอร์ในช่วงเวลานี้"
            : "No sensor readings in this period."}
        </p>
        {range !== "30d" && (
          <button
            type="button"
            className="btn sm"
            onClick={() => onChangeRange("30d")}
          >
            {th ? "ดูข้อมูลย้อนหลัง 30 วัน" : "View last 30 days"}
          </button>
        )}
      </div>
    );
  }
  return (
    <>
      <ChartPlotPanel
        series={series}
        points={points}
        selected={selected}
        selectedIndex={selectedIndex}
        language={language}
        axisTime={axisTime}
        onSelectTime={onSelectTime}
      />
      <ReadingTable
        key={range + activeNode}
        points={points}
        language={language}
        series={series}
      />
    </>
  );
}

function ChartContents({
  fridgeId,
  language,
  latest,
  initialMetric,
}: ChartsProps & { initialMetric: SeriesKey }) {
  const th = language === "th";
  const now = useNow();
  const [metrics, setMetrics] = useState<SeriesKey[]>([initialMetric]);
  const series = CHART_SERIES.filter(({ key }) => metrics.includes(key));
  const [params, setParams] = useSearchParams();
  const range: ChartRange =
    periods.find(([key]) => key === params.get("range"))?.[0] ?? "24h";
  const requestedNode = params.get("node") ?? "";
  const node =
    requestedNode.length <= 128 && !/[\p{Cc}]/u.test(requestedNode)
      ? requestedNode
      : "";
  function setChartFilter(key: "range" | "node", value: string) {
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: true },
    );
    setSelectedTime(null);
  }
  const [selectedTime, setSelectedTime] = useState<number | null>(null);
  const base = "/api/fridges/" + encodeURIComponent(fridgeId);
  const state = useSWR(
    base + "/telemetry?range=" + range,
    (url: string) => getJson(url, readBucket),
    {
      ...swrOptions,
      refreshInterval: 30000,
    },
  );
  const allPoints = useMemo(
    () =>
      mergeTelemetryWithLatest(state.data ?? [], latest, now - ranges[range]),
    [state.data, latest, range, now],
  );
  const nodes = [
    ...new Set(
      allPoints.map((point) => point.nodeId).concat(node ? [node] : []),
    ),
  ].sort();
  const activeNode =
    [node, latest?.nodeId].find(
      (id): id is string => id !== undefined && nodes.includes(id),
    ) ?? nodes[0];
  const points = allPoints.filter((point) => point.nodeId === activeNode);
  const index = points.findIndex((point) => point.timeS === selectedTime);
  const selected = points[index] ?? points.at(-1);
  const plottedSeconds = (points.at(-1)?.timeS ?? 0) - (points[0]?.timeS ?? 0);
  const axisTime = selectAxisTimeFormatter(language, plottedSeconds);

  return (
    <section className="chart-page">
      <div className="page-head">
        <h1>{th ? "กราฟเซนเซอร์" : "Sensor charts"}</h1>
        <Link
          className="inline-flex min-h-11 items-center gap-1.5 px-2 text-sm font-semibold text-muted-foreground hover:text-foreground sm:min-h-9"
          to={{
            pathname:
              "/fridges/" +
              encodeURIComponent(fridgeId) +
              "/monitoring/history",
            search: new URLSearchParams({
              ...Object.fromEntries(params),
              kind: "door",
            }).toString(),
          }}
        >
          <DoorOpen size={16} aria-hidden="true" />
          {th ? "ประวัติประตู" : "Door history"}
        </Link>
      </div>
      <ChartFilterControls
        language={language}
        metrics={metrics}
        onToggleMetric={(key) =>
          setMetrics((prev) => toggleSeriesSafely(prev, key))
        }
        range={range}
        onChangeRange={(nextRange) => {
          setChartFilter("range", nextRange);
        }}
        nodes={nodes}
        activeNode={activeNode}
        onChangeNode={(nextNode) => {
          setChartFilter("node", nextNode);
        }}
      />
      {state.error && (
        <StatusAlert
          action={
            <button
              type="button"
              className="btn sm"
              onClick={() => void state.mutate()}
            >
              {th ? "ลองใหม่" : "Retry"}
            </button>
          }
        >
          {th ? "โหลดค่าจากเซนเซอร์ไม่ได้" : "Could not load sensor readings"}
        </StatusAlert>
      )}
      {state.isLoading && (
        <div className="grid gap-3">
          <output className="sr-only">{th ? "กำลังโหลด…" : "Loading…"}</output>
          <Skeleton className="h-56 w-full" />
        </div>
      )}
      <ChartResultsView
        series={series}
        points={points}
        selected={selected}
        selectedIndex={index}
        language={language}
        axisTime={axisTime}
        range={range}
        activeNode={activeNode}
        hasError={Boolean(state.error)}
        isLoading={state.isLoading}
        onSelectTime={setSelectedTime}
        onChangeRange={(nextRange) => setChartFilter("range", nextRange)}
      />
    </section>
  );
}
