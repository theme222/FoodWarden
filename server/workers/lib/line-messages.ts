import type { AppBindings } from "../types";
import { capLineText } from "./line-format";

export type LineTestState = "queued" | "accepted" | "failed";

export function fridgePath(id: string): string {
  return `/fridges/${encodeURIComponent(id)}`;
}
function bangkokDay(timestamp: number): string {
  return new Date((timestamp + 7 * 3600) * 1000).toISOString().slice(0, 10);
}
const LINE_CLOCK_FORMATTER = new Intl.DateTimeFormat("th-TH", {
  timeZone: "Asia/Bangkok",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

function lineClock(timestamp: number): string {
  return LINE_CLOCK_FORMATTER.format(timestamp * 1000);
}
export function shortLineLabel(value: string, limit = 80): string {
  return capLineText(
    value
      .replace(/[\p{Cc}\p{Zl}\p{Zp}]+/gu, " ")
      .replace(/\b(?:https?:\/\/|www\.)\S+/gi, "")
      .trim(),
    limit,
  );
}
export function lineMessage(
  env: AppBindings,
  title: string,
  lines: string[],
  action: string,
  path: string,
): string {
  const content = capLineText(
    [title, ...lines.filter(Boolean)].join("\n"),
    420,
  );
  try {
    const configured = new URL(env.BETTER_AUTH_URL ?? "");
    const link = new URL(path, configured.origin);
    if (configured.protocol === "https:" && link.origin === configured.origin)
      return `${content}\n\n${action}\n${link.href}`;
  } catch {
    return content;
  }
  return content;
}
export const doorNotices = {
  OBSTRUCTION_ERROR: ["พบสิ่งกีดขวางที่ประตู", "ตรวจว่ามีของขวางและประตูปิดสนิทหรือไม่"],
  TIMEOUT_ERROR: ["ประตูปิดไม่สำเร็จ", "ลองเดินไปปิดประตูและตรวจสิ่งกีดขวาง"],
  FAULT_LOCKOUT: [
    "มอเตอร์ปิดประตูหยุดทำงานชั่วคราว",
    "ลองปิดประตูด้วยมือและตรวจสิ่งกีดขวาง",
  ],
  CONTRADICTION_ERROR: ["ตรวจสถานะประตูไม่แน่ชัด", "ลองเดินไปตรวจว่าประตูปิดสนิทหรือไม่"],
} as const;
export function doorLineMessage(
  env: AppBindings,
  fridgeId: string,
  name: string,
  timestamp: number,
  notice: readonly [string, string],
) {
  return lineMessage(
    env,
    `⚠️ ${notice[0]} · ${shortLineLabel(name)}`,
    [`เวลา ${lineClock(timestamp)} น.`, notice[1]],
    "ดูเหตุการณ์ประตู",
    `${fridgePath(fridgeId)}/monitoring/history?kind=door&date=${bangkokDay(timestamp)}`,
  );
}
const THAI_MONTHS = [
  "ม.ค.",
  "ก.พ.",
  "มี.ค.",
  "เม.ย.",
  "พ.ค.",
  "มิ.ย.",
  "ก.ค.",
  "ส.ค.",
  "ก.ย.",
  "ต.ค.",
  "พ.ย.",
  "ธ.ค.",
] as const;

function formatThaiExpiryDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return isoDate;
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return isoDate;
  }
  return `${day} ${THAI_MONTHS[month - 1]} ${year + 543}`;
}

export function sensorLineMessage(
  env: AppBindings,
  fridgeId: string,
  name: string,
  timestamp: number,
  metric: "temperature" | "voc",
  value: number,
  nodeId: string,
) {
  const warm = metric === "temperature";
  const label = shortLineLabel(name);
  return lineMessage(
    env,
    warm
      ? `⚠️ อุณหภูมิตู้เย็นสูง (${value.toFixed(1)}°C) · ${label}`
      : `⚠️ มีกลิ่นผิดปกติในตู้เย็น · ${label}`,
    [
      `เวลา ${lineClock(timestamp)} น.`,
      warm
        ? "ตรวจว่าประตูปิดสนิทและไม่มีของขวาง"
        : "อาจมีอาหารเริ่มเสียหรือกลิ่นแรง ควรเปิดตรวจอาหารในตู้",
    ],
    warm ? "ดูกราฟอุณหภูมิ" : "ดูแนวโน้มคุณภาพอากาศ",
    `${fridgePath(fridgeId)}/monitoring?${new URLSearchParams({ metric, node: nodeId })}`,
  );
}

export function formatYesterdaySummary(
  doorFaults: number,
  sensorAlerts: number,
): string {
  const parts: string[] = [];
  if (doorFaults > 0) parts.push(`ประตูขัดข้อง ${doorFaults} ครั้ง`);
  if (sensorAlerts > 0) parts.push(`เตือนอุณหภูมิ/กลิ่น ${sensorAlerts} ครั้ง`);
  return parts.length > 0 ? `• เมื่อวาน: ${parts.join(" · ")}` : "";
}
export function lineFoodLabel(
  item: { name_th: string; name_en: string; estimated_expiry_date: string },
  today: string,
): string {
  const expiry =
    item.estimated_expiry_date < today
      ? "หมดอายุแล้ว"
      : item.estimated_expiry_date === today
        ? "หมดอายุวันนี้"
        : `หมดอายุ ${formatThaiExpiryDate(item.estimated_expiry_date)}`;
  return `${shortLineLabel(item.name_th || item.name_en, 48)} · ${expiry}`;
}
