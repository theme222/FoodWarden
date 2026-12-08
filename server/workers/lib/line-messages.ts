import type { AppBindings } from "../types";
import type { DoorEvent } from "./door-events";
import { capLineText } from "./line-format";
import type { TelemetrySample } from "./telemetry";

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
  maxLength = 420,
): string {
  const content = capLineText(
    [title, ...lines.filter(Boolean)].join("\n"),
    maxLength,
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

const DOOR_STATUS_LABELS: Record<string, string> = {
  SUCCESS: "ประตูปิดอัตโนมัติสำเร็จ",
  CLOSING: "กำลังปิดประตู",
  ABORTED: "ยกเลิกการปิดประตู",
  OBSTRUCTION_ERROR: "พบสิ่งกีดขวางที่ประตู",
  TIMEOUT_ERROR: "ประตูปิดไม่สำเร็จ",
  FAULT_LOCKOUT: "มอเตอร์ล็อกนิรภัย",
  CONTRADICTION_ERROR: "เซนเซอร์ประตูขัดแย้ง",
};

export function liveSummaryLineMessage(
  env: AppBindings,
  params: {
    fridgeId: string;
    name: string;
    nowS: number;
    today: string;
    telemetry: TelemetrySample | null;
    door: DoorEvent | null;
    items: Array<{
      name_th: string;
      name_en: string;
      estimated_expiry_date: string;
    }>;
    totalItems: number;
    expiringCount: number;
  },
): string {
  const lines: string[] = [`เวลา ${lineClock(params.nowS)} น.`];
  const tel = params.telemetry;
  if (tel) {
    lines.push(
      tel.temp_celsius != null
        ? `• อุณหภูมิ: ${tel.temp_celsius.toFixed(1)}°C (${tel.temp_celsius > 8 ? "ร้อนเกินไป" : "ปกติ"})`
        : "• อุณหภูมิ: รอข้อมูล",
      tel.voc_index != null
        ? `• คุณภาพอากาศ: ${Math.round(tel.voc_index)} VOC (${tel.voc_index >= 250 ? "เสี่ยงอาหารเสีย" : "ปกติ"})`
        : "• คุณภาพอากาศ: รอข้อมูล",
    );
    if (tel.light_ldr != null) {
      lines.push(
        `• แสงในตู้: ${Math.round(tel.light_ldr)} LDR (${tel.light_ldr > 50 ? "ประตูเปิด" : "ปิดสนิท"})`,
      );
    }
  } else {
    lines.push("• เซนเซอร์: ยังไม่มีข้อมูล");
  }
  if (params.door) {
    const label = DOOR_STATUS_LABELS[params.door.status] ?? params.door.status;
    lines.push(
      `• ประตูล่าสุด: ${label} (${lineClock(params.door.timestamp_s)} น.)`,
    );
  }
  if (params.totalItems === 0) {
    lines.push("• อาหารในตู้: ยังไม่มีรายการ");
  } else {
    const expiringNote =
      params.expiringCount > 0
        ? ` (ใกล้หมดอายุ ${params.expiringCount} รายการ)`
        : "";
    lines.push(`• อาหารในตู้ ${params.totalItems} รายการ${expiringNote}`);
    for (const item of params.items) {
      lines.push(`  - ${lineFoodLabel(item, params.today)}`);
    }
    if (params.totalItems > params.items.length) {
      lines.push(`  - และอีก ${params.totalItems - params.items.length} รายการ`);
    }
  }
  return lineMessage(
    env,
    `🧊 สรุปสถานะตู้เย็นสด · ${shortLineLabel(params.name)}`,
    lines,
    "เปิดดูตู้เย็น",
    fridgePath(params.fridgeId),
    900,
  );
}
