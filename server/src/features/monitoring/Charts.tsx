import { BarChart3, DoorOpen } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import useSWR from "swr";
import { StatusAlert } from "@/components/status-alert";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { getJson, swrOptions } from "@/lib/api";
import { readBucket } from "@/lib/parsers";
import type { Language, Sample } from "@/lib/types";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";
import {
  CHART_PERIODS,
  CHART_RANGES,
  mergeTelemetryWithLatest,
  selectAxisTimeFormatter,
  type ChartSeriesConfig,
} from "./chart-helpers";
import { ChartFilterControls } from "./ChartFilterControls";
import { ChartPlotPanel } from "./ChartPlotPanel";
import {
  CHART_SERIES,
  toggleSeriesSafely,
  type ChartRange,
  type SeriesKey,
} from "./kpi-selectors";
import { ReadingTable } from "./ReadingTable";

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
  series: ChartSeriesConfig[];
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
      <Card className="flex flex-col items-center gap-3 border-dashed bg-card/70 py-10 text-center">
        <span
          className="grid size-11 place-items-center rounded-full bg-muted text-muted-foreground"
          aria-hidden="true"
        >
          <BarChart3 size={20} />
        </span>
        <p className="m-0 text-sm text-muted-foreground">
          {th
            ? "เลือกค่าที่ต้องการแสดงบนกราฟ"
            : "Select metrics to show on the chart."}
        </p>
      </Card>
    );
  }
  if (!selected) {
    if (hasError || isLoading) return null;
    return (
      <Card className="flex flex-col items-center gap-3 border-dashed bg-card/70 py-10 text-center">
        <span
          className="grid size-11 place-items-center rounded-full bg-muted text-muted-foreground"
          aria-hidden="true"
        >
          <BarChart3 size={20} />
        </span>
        <p className="m-0 text-sm text-muted-foreground">
          {th
            ? "ยังไม่มีข้อมูลจากเซนเซอร์ในช่วงเวลานี้"
            : "No sensor readings in this period."}
        </p>
        {range !== "30d" && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onChangeRange("30d")}
          >
            {th ? "ดูข้อมูลย้อนหลัง 30 วัน" : "View last 30 days"}
          </Button>
        )}
      </Card>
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
    CHART_PERIODS.find(([key]) => key === params.get("range"))?.[0] ?? "24h";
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
      mergeTelemetryWithLatest(
        state.data ?? [],
        latest,
        now - CHART_RANGES[range],
      ),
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
    <section className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <h1 className="m-0 text-xl font-bold tracking-tight text-foreground sm:text-2xl">
          {th ? "กราฟเซนเซอร์" : "Sensor charts"}
        </h1>
        <Link
          className={cn(
            buttonVariants({ variant: "ghost", size: "sm" }),
            "min-h-11 text-muted-foreground hover:text-foreground sm:min-h-9",
          )}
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
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void state.mutate()}
            >
              {th ? "ลองใหม่" : "Retry"}
            </Button>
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
