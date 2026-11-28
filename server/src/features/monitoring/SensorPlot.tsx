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
import { localTimestamp } from "@/lib/format";
import type { Language, Sample } from "@/lib/types";
import { readoutMetricName, type ChartSeriesConfig } from "./chart-helpers";

export function SensorPlot({
  series,
  points,
  language,
  axisTime,
  height,
  readingTime,
}: {
  series: ChartSeriesConfig;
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
    <div className="flex min-w-0 flex-col gap-1.5 [&_.recharts-cartesian-axis-tick]:text-xs">
      <div className="flex items-center justify-between gap-2">
        <h2 className="m-0 text-sm font-bold text-foreground">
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
              stroke="var(--muted-foreground)"
              strokeDasharray="4 4"
            />
            {readingTime !== null && (
              <ReferenceLine x={readingTime} stroke="var(--muted-foreground)" />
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
                      fill: "var(--card)",
                    }
                  : false
              }
              activeDot={{ r: 5 }}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      ) : (
        <p className="m-0 text-xs text-muted-foreground">
          {th
            ? "เซนเซอร์ไม่ได้ส่งค่านี้ในช่วงที่เลือก"
            : "No values for this metric in the selected period."}
        </p>
      )}
      {valueCount > 0 && (
        <p className="m-0 text-xs text-muted-foreground">
          {th ? "เส้นประแสดงเกณฑ์" : "Dashed line shows the threshold"} (
          {series.limit} {series.unit})
        </p>
      )}
    </div>
  );
}
