import type { Language, Sample } from "@/lib/types";
import type { CHART_SERIES } from "./kpi-selectors";

export const CHART_RANGES = {
  "1h": 3600,
  "24h": 86400,
  "7d": 604800,
  "30d": 2592000,
  all: Number.POSITIVE_INFINITY,
};

export const CHART_PERIODS = [
  ["1h", "1 ชั่วโมง", "1 hour", "1 ชม.", "1h"],
  ["24h", "24 ชั่วโมง", "24 hours", "24 ชม.", "24h"],
  ["7d", "7 วัน", "7 days", "7 วัน", "7d"],
  ["30d", "30 วัน", "30 days", "30 วัน", "30d"],
  ["all", "ทั้งหมด", "All", "ทั้งหมด", "All"],
] as const;

export type ChartSeriesConfig = (typeof CHART_SERIES)[number];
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

export function selectAxisTimeFormatter(
  language: Language,
  plottedSeconds: number,
): Intl.DateTimeFormat {
  const mode: AxisTickMode =
    plottedSeconds <= CHART_RANGES["24h"]
      ? "time"
      : plottedSeconds < CHART_RANGES["7d"]
        ? "dateTime"
        : "date";
  return AXIS_TIME_FORMATTERS[language][mode];
}

export function mergeTelemetryWithLatest(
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

export function readoutMetricName(
  series: ChartSeriesConfig,
  language: Language,
): string {
  if (language === "en") return series.en;
  return series.key === "voc" ? "คุณภาพอากาศ" : series.th;
}
