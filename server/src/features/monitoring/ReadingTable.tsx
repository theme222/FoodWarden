import { useRef, useState } from "react";
import useSWR from "swr";
import { StatusAlert } from "@/components/status-alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getJson, swrOptions } from "@/lib/api";
import { localTimestamp } from "@/lib/format";
import { readTelemetryPage } from "@/lib/parsers";
import type { Language, Sample } from "@/lib/types";
import { readoutMetricName, type ChartSeriesConfig } from "./chart-helpers";
import type { ChartRange } from "./kpi-selectors";

const PAGE_SIZE = 10;

export function ReadingTable({
  fridgeId,
  range,
  activeNode,
  fallbackPoints,
  language,
  series,
}: {
  fridgeId: string;
  range: ChartRange;
  activeNode: string | undefined;
  fallbackPoints: Sample[];
  language: Language;
  series: ChartSeriesConfig[];
}) {
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [editingPage, setEditingPage] = useState<string | null>(null);
  const skipNextBlurCommitRef = useRef(false);
  const th = language === "th";
  const nodeQuery = activeNode ? `&node=${encodeURIComponent(activeNode)}` : "";
  const url =
    `/api/fridges/${encodeURIComponent(fridgeId)}/telemetry` +
    `?range=${range}&mode=page&page=${page}&pageSize=${PAGE_SIZE}${nodeQuery}`;

  const state = useSWR(
    open ? url : null,
    (endpoint: string) => getJson(endpoint, readTelemetryPage),
    {
      ...swrOptions,
      revalidateOnFocus: false,
      dedupingInterval: 60_000,
      keepPreviousData: true,
    },
  );

  const serverHasPagination =
    state.data?.total !== null &&
    state.data?.total !== undefined &&
    state.data?.totalPages !== null &&
    state.data?.totalPages !== undefined;

  const fallbackTotal = fallbackPoints.length;
  const fallbackPages = Math.max(1, Math.ceil(fallbackTotal / PAGE_SIZE));
  const totalCount = serverHasPagination ? state.data!.total! : fallbackTotal;
  const pages = serverHasPagination
    ? Math.max(1, state.data!.totalPages!)
    : fallbackPages;
  const current = Math.min(Math.max(1, page), pages);

  const rows: Sample[] = serverHasPagination
    ? state.data!.samples
    : (() => {
        const end = fallbackPoints.length - (current - 1) * PAGE_SIZE;
        return fallbackPoints
          .slice(Math.max(0, end - PAGE_SIZE), end)
          .reverse();
      })();

  function jumpToPage(nextPage: number) {
    skipNextBlurCommitRef.current = false;
    setPage(Math.min(pages, Math.max(1, nextPage)));
    setEditingPage(null);
  }

  function commitEditingPage() {
    if (skipNextBlurCommitRef.current) {
      skipNextBlurCommitRef.current = false;
      setEditingPage(null);
      return;
    }
    if (editingPage === null) return;
    const parsed = Number.parseInt(editingPage, 10);
    if (Number.isFinite(parsed)) {
      setPage(Math.min(pages, Math.max(1, parsed)));
    }
    setEditingPage(null);
  }

  return (
    <details
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
      className="rounded-xl border border-border bg-card px-4 py-2 shadow-xs"
    >
      <summary className="flex min-h-11 cursor-pointer items-center py-2 text-sm font-semibold text-foreground select-none">
        <span>
          {th ? "ตารางค่าที่วัดได้" : "Readings table"}
          {open && (
            <>
              {" "}
              (<span className="tabular-nums">{totalCount}</span>)
            </>
          )}
        </span>
      </summary>
      {open && state.error ? (
        <div className="pt-1 pb-2">
          <StatusAlert
            action={
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={state.isValidating}
                onClick={() => void state.mutate().catch(() => {})}
              >
                {th ? "ลองใหม่" : "Retry"}
              </Button>
            }
          >
            {th ? "โหลดตารางค่าที่วัดไม่ได้" : "Could not load readings table"}
          </StatusAlert>
        </div>
      ) : open && state.isLoading && !state.data ? (
        <div className="grid gap-2 pt-1 pb-2">
          <output className="sr-only">{th ? "กำลังโหลด…" : "Loading…"}</output>
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-full" />
        </div>
      ) : (
        <div className="pt-1 pb-2">
          <Table
            className="min-w-[440px] [&_th:first-child]:min-w-[11rem]"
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
                <TableRow key={`${row.nodeId}:${row.timeS}`}>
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
      )}
      {pages > 1 && (
        <div className="flex items-center justify-between gap-2 border-t border-border py-2.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={current <= 1}
            onPointerDown={() => {
              skipNextBlurCommitRef.current = true;
            }}
            onClick={() => jumpToPage(current - 1)}
          >
            {th ? "ใหม่กว่า" : "Newer"}
          </Button>
          <div className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground tabular-nums">
            <input
              type="text"
              inputMode="numeric"
              aria-label={th ? "หน้าปัจจุบัน" : "Current page"}
              value={editingPage ?? String(current)}
              onFocus={(event) => {
                skipNextBlurCommitRef.current = false;
                setEditingPage(String(current));
                event.currentTarget.select();
              }}
              onChange={(event) =>
                setEditingPage(event.target.value.replace(/[^0-9]/g, ""))
              }
              onBlur={commitEditingPage}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  commitEditingPage();
                  skipNextBlurCommitRef.current = true;
                  event.currentTarget.blur();
                } else if (event.key === "Escape") {
                  skipNextBlurCommitRef.current = true;
                  setEditingPage(null);
                  event.currentTarget.blur();
                }
              }}
              style={{ width: `${Math.max(2, String(pages).length) + 1}ch` }}
              className="min-h-11 min-w-11 rounded-xs border-0 bg-transparent px-1 text-center text-base font-semibold text-foreground tabular-nums underline decoration-dashed underline-offset-4 focus:bg-secondary focus:no-underline focus:outline-2 focus:outline-ring sm:min-h-8 sm:min-w-8 sm:text-xs"
            />
            <span>/ {pages}</span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={current >= pages}
            onPointerDown={() => {
              skipNextBlurCommitRef.current = true;
            }}
            onClick={() => jumpToPage(current + 1)}
          >
            {th ? "เก่ากว่า" : "Older"}
          </Button>
        </div>
      )}
    </details>
  );
}
