import type { DoorEvent, Language, Sample } from "@/lib/types";

export type ChartRange = "1h" | "24h" | "7d" | "30d" | "all";
export type SeriesKey = "temperature" | "voc" | "light";
type KpiTone = "dark" | "limey" | "soft" | "mint" | "bad" | "idle";

export const TEMP_DANGER_C = 8;
export const VOC_DANGER = 250;
export const LIGHT_OPEN_LDR = 50;

export const CHART_SERIES = [
  {
    key: "temperature",
    th: "อุณหภูมิ",
    en: "Temperature",
    unit: "°C",
    limit: TEMP_DANGER_C,
    max: 12,
    color: "#D9531E",
    textColor: "#A63A0E",
  },
  {
    key: "voc",
    th: "คุณภาพอากาศ (VOC)",
    en: "VOC",
    unit: "VOC",
    limit: VOC_DANGER,
    max: 350,
    color: "#1971C2",
    textColor: "#14599B",
  },
  {
    key: "light",
    th: "แสงในตู้",
    en: "Light",
    unit: "LDR",
    limit: LIGHT_OPEN_LDR,
    max: 1600,
    color: "#B57F00",
    textColor: "#785300",
  },
] as const;

export function deriveTelemetryAlerts(
  latest: Sample | null,
): Array<"warm" | "spoil"> {
  if (!latest) return [];
  const alerts: Array<"warm" | "spoil"> = [];
  if (latest.temperature !== null && latest.temperature > TEMP_DANGER_C) {
    alerts.push("warm");
  }
  if (latest.voc !== null && latest.voc >= VOC_DANGER) {
    alerts.push("spoil");
  }
  return alerts;
}

export interface KpiTileSummary {
  id: "temperature" | "voc" | "light" | "door";
  tone: KpiTone;
  reading: string;
  unit: string;
  verdict: string;
  alert: boolean;
}

export function deriveKpiSummary(
  latest: Sample | null,
  doorEvents: readonly DoorEvent[],
  nowS: number,
  language: Language,
): KpiTileSummary[] {
  const th = language === "th";
  const temp = latest?.temperature ?? null;
  const voc = latest?.voc ?? null;
  const light = latest?.light ?? null;
  const latestDoor = doorEvents[0] ?? null;

  const tempAlert = temp !== null && temp > TEMP_DANGER_C;
  const vocAlert = voc !== null && voc >= VOC_DANGER;
  const lightOpen = light !== null && light > LIGHT_OPEN_LDR;
  const doorProblem =
    latestDoor !== null &&
    latestDoor.status !== "SUCCESS" &&
    latestDoor.status !== "CLOSING";

  const doorAgeMin = latestDoor
    ? Math.max(0, Math.round((nowS - latestDoor.timestampS) / 60))
    : null;
  const doorAgeLabel =
    doorAgeMin === null
      ? ""
      : doorAgeMin < 60
        ? th
          ? `${doorAgeMin} นาที`
          : `${doorAgeMin}m ago`
        : doorAgeMin < 1440
          ? th
            ? `${Math.round(doorAgeMin / 60)} ชม.`
            : `${Math.round(doorAgeMin / 60)}h ago`
          : th
            ? `${Math.round(doorAgeMin / 1440)} วัน`
            : `${Math.round(doorAgeMin / 1440)}d ago`;

  return [
    {
      id: "temperature",
      tone: temp === null ? "idle" : tempAlert ? "bad" : "dark",
      reading: temp === null ? "—" : temp.toFixed(1),
      unit: "°C",
      verdict:
        temp === null
          ? th
            ? "รอข้อมูล"
            : "Waiting"
          : tempAlert
            ? th
              ? "ร้อนเกินไป"
              : "Too warm"
            : th
              ? "เย็นพอดี"
              : "Cold enough",
      alert: tempAlert,
    },
    {
      id: "voc",
      tone: voc === null ? "idle" : vocAlert ? "bad" : "limey",
      reading: voc === null ? "—" : String(Math.round(voc)),
      unit: "VOC",
      verdict:
        voc === null
          ? th
            ? "รอข้อมูล"
            : "Waiting"
          : vocAlert
            ? th
              ? "กลิ่นผิดปกติ"
              : "Possible spoilage"
            : th
              ? "อากาศปกติ"
              : "Smells fine",
      alert: vocAlert,
    },
    {
      id: "light",
      tone: light === null ? "idle" : "soft",
      reading: light === null ? "—" : String(Math.round(light)),
      unit: "LDR",
      verdict:
        light === null
          ? th
            ? "รอข้อมูล"
            : "Waiting"
          : lightOpen
            ? th
              ? "เปิดประตูอยู่"
              : "Door open"
            : th
              ? "ปิดสนิท"
              : "Dark inside",
      alert: false,
    },
    {
      id: "door",
      tone: doorProblem
        ? "bad"
        : latestDoor || light !== null
          ? "mint"
          : "idle",
      reading: doorProblem
        ? th
          ? "ติดขัด"
          : "Alert"
        : latestDoor?.status === "CLOSING"
          ? th
            ? "กำลังปิด"
            : "Closing"
          : lightOpen
            ? th
              ? "แง้มอยู่"
              : "Ajar"
            : th
              ? "ปิดสนิท"
              : "Shut",
      unit: doorAgeLabel,
      verdict: doorProblem
        ? th
          ? "ตรวจสิ่งกีดขวาง"
          : "Check door arm"
        : latestDoor?.status === "SUCCESS"
          ? th
            ? "ปิดอัตโนมัติแล้ว"
            : "Auto-closed"
          : th
            ? "พร้อมทำงาน"
            : "Ready",
      alert: doorProblem,
    },
  ];
}

export function toggleSeriesSafely(
  enabled: readonly SeriesKey[],
  key: SeriesKey,
): SeriesKey[] {
  if (enabled.includes(key)) {
    if (enabled.length <= 1) return [...enabled];
    return enabled.filter((entry) => entry !== key);
  }
  return [...enabled, key];
}
