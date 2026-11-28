import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { localTimestamp } from "@/lib/format";
import type { Language, Sample } from "@/lib/types";
import { readoutMetricName, type ChartSeriesConfig } from "./chart-helpers";

const PAGE_SIZE = 10;

export function ReadingTable({
  points,
  language,
  series,
}: {
  points: Sample[];
  language: Language;
  series: ChartSeriesConfig[];
}) {
  const [page, setPage] = useState(0);
  const th = language === "th";
  const pages = Math.ceil(points.length / PAGE_SIZE);
  const current = Math.min(page, pages - 1);
  const end = points.length - current * PAGE_SIZE;
  const rows = points.slice(Math.max(0, end - PAGE_SIZE), end).reverse();

  return (
    <details className="rounded-xl border border-border bg-card px-4 py-2 shadow-xs">
      <summary className="cursor-pointer py-2 text-sm font-semibold text-foreground select-none">
        {th ? "ตารางค่าที่วัดได้" : "Readings table"} ({points.length})
      </summary>
      <div className="pt-1 pb-2">
        <Table
          className="min-w-[440px] [&_th:first-child]:min-w-[11rem]"
          scrollLabel={th ? "ตารางค่าที่วัดได้" : "Readings table"}
        >
          <TableHeader>
            <TableRow>
              <TableHead
                scope="col"
                className="text-xs font-semibold text-muted-foreground"
              >
                {th ? "เวลา (ไทย)" : "Time (Bangkok)"}
              </TableHead>
              {series.map((entry) => (
                <TableHead
                  key={entry.key}
                  scope="col"
                  className="text-xs font-semibold text-muted-foreground"
                >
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
                <TableCell className="tabular-nums">
                  {localTimestamp(row.timeS, language)}
                </TableCell>
                {series.map(({ key }) => (
                  <TableCell key={key} className="tabular-nums">
                    {row[key] ?? "—"}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {pages > 1 && (
        <div className="flex items-center justify-between gap-2 border-t border-border py-2.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={current === 0}
            onClick={() => setPage(current - 1)}
          >
            {th ? "ใหม่กว่า" : "Newer"}
          </Button>
          <output className="text-xs font-medium text-muted-foreground tabular-nums">
            {current + 1} / {pages}
          </output>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={current + 1 >= pages}
            onClick={() => setPage(current + 1)}
          >
            {th ? "เก่ากว่า" : "Older"}
          </Button>
        </div>
      )}
    </details>
  );
}
