import { DoorClosed, Package, Thermometer } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { words } from "@/i18n/words";
import { localTimestamp } from "@/lib/format";
import type { Language } from "@/lib/types";
import type { ActivityKind, ActivityRow } from "./activity-parser";

const icons = { inventory: Package, door: DoorClosed, sensor: Thermometer };

const INVENTORY_ACTIONS = {
  th: { created: "เพิ่ม", updated: "แก้ไข", deleted: "นำออก" },
  en: { created: "Added", updated: "Edited", deleted: "Removed" },
} as const;

const INVENTORY_SOURCES = {
  th: { CAMERA: "กล้อง", WEB_MANUAL: "เว็บ" },
  en: { CAMERA: "Camera", WEB_MANUAL: "Web" },
} as const;

function ActivityDetail({
  row,
  language,
}: {
  row: ActivityRow;
  language: Language;
}) {
  if (row.kind === "door") {
    return (
      <>
        {words[language][`door_${row.event.status}`]} · {row.event.nodeId}
      </>
    );
  }
  if (row.kind === "sensor") {
    const { nodeId, temperature, voc, light } = row.sample;
    return (
      <>
        <strong>{nodeId}</strong>
        <br />
        {temperature ?? "—"} °C · {voc ?? "—"} VOC · {light ?? "—"} LDR
      </>
    );
  }
  const name =
    language === "th" ? row.nameTh || row.nameEn : row.nameEn || row.nameTh;
  const source = row.source ? INVENTORY_SOURCES[language][row.source] : null;
  return (
    <>
      {INVENTORY_ACTIONS[language][row.action]} <strong>{name}</strong>
      {source && <span className="small"> · {source}</span>}
    </>
  );
}

export function ActivityPagination({
  language,
  pageNumber,
  hasPrev,
  hasNext,
  onPrev,
  onNext,
}: {
  language: Language;
  pageNumber: number;
  hasPrev: boolean;
  hasNext: boolean;
  onPrev: () => void;
  onNext: () => void;
}) {
  const th = language === "th";
  if (!hasPrev && !hasNext) return null;
  return (
    <div className="history-pagination">
      <Button
        type="button"
        size="sm"
        className="min-h-11 sm:min-h-8"
        disabled={!hasPrev}
        onClick={onPrev}
      >
        {th ? "ใหม่กว่า" : "Newer"}
      </Button>
      <output>
        {th ? "หน้า" : "Page"} {pageNumber}
      </output>
      <Button
        type="button"
        size="sm"
        className="min-h-11 sm:min-h-8"
        disabled={!hasNext}
        onClick={onNext}
      >
        {th ? "เก่ากว่า" : "Older"}
      </Button>
    </div>
  );
}

export function ActivityTable({
  rows,
  kind,
  language,
}: {
  rows: ActivityRow[];
  kind: ActivityKind;
  language: Language;
}) {
  const th = language === "th";
  if (rows.length === 0) {
    return (
      <p className="empty-state">
        {th ? "ไม่มีรายการในช่วงนี้" : "No activity for this selection."}
      </p>
    );
  }
  const Icon = icons[kind];
  return (
    <Table
      className="history-table activity-table"
      scrollLabel={th ? "ตารางประวัติ" : "Activity table"}
    >
      <TableHeader>
        <TableRow>
          <TableHead scope="col">{th ? "เหตุการณ์" : "Activity"}</TableHead>
          <TableHead scope="col">
            {th ? "เวลา (ไทย)" : "Time (Bangkok)"}
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.id}>
            <TableCell>
              <span className="flex items-start gap-2">
                <Icon
                  aria-hidden="true"
                  size={17}
                  className="mt-0.5 shrink-0 text-leaf"
                />
                <span className="min-w-0">
                  <ActivityDetail row={row} language={language} />
                </span>
              </span>
            </TableCell>
            <TableCell>
              <time dateTime={new Date(row.time * 1000).toISOString()}>
                {localTimestamp(row.time, language)}
              </time>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
