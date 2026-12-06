import { readDoorEventList, readSample } from "@/lib/parsers";
import type { DoorEvent, Sample } from "@/lib/types";

export const ACTIVITY_KINDS = ["inventory", "door", "sensor"] as const;
export type ActivityKind = (typeof ACTIVITY_KINDS)[number];

export type ActivityRow =
  | {
      id: number;
      time: number;
      kind: "inventory";
      action: "created" | "updated" | "deleted";
      nameTh: string;
      nameEn: string;
      source: "CAMERA" | "WEB_MANUAL" | null;
    }
  | { id: number; time: number; kind: "door"; event: DoorEvent }
  | { id: number; time: number; kind: "sensor"; sample: Sample };

export function parseActivityPage(value: unknown, kind: ActivityKind) {
  if (
    !value ||
    typeof value !== "object" ||
    !("rows" in value) ||
    !Array.isArray(value.rows)
  ) {
    throw new Error("Invalid activity response");
  }
  const rows = (value.rows as unknown[]).flatMap((row): ActivityRow[] => {
    if (
      !row ||
      typeof row !== "object" ||
      !("id" in row) ||
      typeof row.id !== "number"
    )
      return [];
    const id = row.id;
    if (kind === "door") {
      const [event] = readDoorEventList({ events: [row] });
      return event ? [{ id, time: event.timestampS, kind, event }] : [];
    }
    if (kind === "sensor") {
      const sample = readSample(row);
      return sample ? [{ id, time: sample.timeS, kind, sample }] : [];
    }
    if (
      !("action" in row) ||
      (row.action !== "created" &&
        row.action !== "updated" &&
        row.action !== "deleted") ||
      !("timestamp_s" in row) ||
      typeof row.timestamp_s !== "number" ||
      !("name_th" in row) ||
      typeof row.name_th !== "string" ||
      !("name_en" in row) ||
      typeof row.name_en !== "string"
    )
      return [];
    return [
      {
        id,
        time: row.timestamp_s,
        kind,
        action: row.action,
        nameTh: row.name_th,
        nameEn: row.name_en,
        source:
          "source" in row &&
          (row.source === "CAMERA" || row.source === "WEB_MANUAL")
            ? row.source
            : null,
      },
    ];
  });
  const next =
    "next" in value && typeof value.next === "string" ? value.next : null;
  return { rows, next };
}
