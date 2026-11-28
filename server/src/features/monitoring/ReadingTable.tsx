import { useState } from "react";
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
