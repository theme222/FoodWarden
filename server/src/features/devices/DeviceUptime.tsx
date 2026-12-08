import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from "react";
import useSWR from "swr";
import { StatusAlert } from "@/components/status-alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Skeleton } from "@/components/ui/skeleton";
import { getJson, isAccessError, swrOptions } from "@/lib/api";
import type { Language } from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  classifyBucket,
  formatDuration,
  formatUptimePercent,
  mergeBuckets,
  nodeTitle,
  readUptime,
  summarizeOverallStatus,
  type BucketStatus,
  type MergedBucket,
} from "./uptime-helpers";

const BAR_COLORS: Record<BucketStatus, string> = {
  operational: "bg-fresh",
  partial: "bg-soon",
  outage: "bg-destructive",
  nodata: "bg-muted-foreground/20",
};

const BANNER_STYLES = {
  operational: {
    box: "border-fresh-border bg-fresh-surface text-fresh-ink",
    dot: "bg-fresh",
  },
  degraded: {
    box: "border-soon-border bg-soon-surface text-soon-ink",
    dot: "bg-soon",
  },
  collecting: {
    box: "border-border bg-secondary/70 text-muted-foreground",
    dot: "bg-muted-foreground",
  },
} as const;

type ActiveSlot = { nodeId: string; index: number } | null;
type PinnedEntry = { nodeId: string; index: number; compact: boolean } | null;

const TIME_FORMATTERS: Record<Language, Intl.DateTimeFormat> = {
  th: new Intl.DateTimeFormat("th-TH", {
    timeZone: "Asia/Bangkok",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }),
  en: new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Bangkok",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }),
};

const HOUR_FORMATTERS: Record<Language, Intl.DateTimeFormat> = {
  th: new Intl.DateTimeFormat("th-TH", {
    timeZone: "Asia/Bangkok",
    hour: "2-digit",
    minute: "2-digit",
  }),
  en: new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Bangkok",
    hour: "2-digit",
    minute: "2-digit",
  }),
};

const DATE_FORMATTERS: Record<Language, Intl.DateTimeFormat> = {
  th: new Intl.DateTimeFormat("th-TH", {
    timeZone: "Asia/Bangkok",
    month: "short",
    day: "numeric",
  }),
  en: new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Bangkok",
    month: "short",
    day: "numeric",
  }),
};

const PERCENT_FORMATTERS: Record<Language, Intl.NumberFormat> = {
  th: new Intl.NumberFormat("th", {
    style: "percent",
    maximumFractionDigits: 1,
  }),
  en: new Intl.NumberFormat("en", {
    style: "percent",
    maximumFractionDigits: 1,
  }),
};

const COMPACT_QUERY = "(max-width: 639px)";

function subscribeCompactMobile(callback: () => void) {
  if (
    typeof window === "undefined" ||
    typeof window.matchMedia !== "function"
  ) {
    return () => {};
  }
  const mq = window.matchMedia(COMPACT_QUERY);
  mq.addEventListener("change", callback);
  return () => mq.removeEventListener("change", callback);
}

function getCompactMobileSnapshot() {
  if (
    typeof window === "undefined" ||
    typeof window.matchMedia !== "function"
  ) {
    return false;
  }
  return window.matchMedia(COMPACT_QUERY).matches;
}

function useCompactMobile() {
  return useSyncExternalStore(
    subscribeCompactMobile,
    getCompactMobileSnapshot,
    () => false,
  );
}

export function DeviceUptime({
  fridgeId,
  language,
}: {
  fridgeId: string;
  language: Language;
}) {
  const th = language === "th";
  const [range, setRange] = useState<"6h" | "24h" | "72h">("24h");
  const [endS, setEndS] = useState<number | null>(null);
  const [pinnedEntry, setPinnedEntry] = useState<PinnedEntry>(null);
  const [hoverSlot, setHoverSlot] = useState<ActiveSlot>(null);
  const compactMobile = useCompactMobile();
  const pinnedSlot =
    pinnedEntry && pinnedEntry.compact === compactMobile
      ? { nodeId: pinnedEntry.nodeId, index: pinnedEntry.index }
      : null;
  const inspectedSlot = pinnedSlot ?? hoverSlot;
  const cardRef = useRef<HTMLDivElement>(null);
  const lastPointerTypeRef = useRef<string>("");
  const hoverCloseTimerRef = useRef<number | null>(null);

  function cancelHoverClose() {
    if (hoverCloseTimerRef.current !== null) {
      window.clearTimeout(hoverCloseTimerRef.current);
      hoverCloseTimerRef.current = null;
    }
  }

  function scheduleHoverClose(nodeId: string, index: number) {
    cancelHoverClose();
    hoverCloseTimerRef.current = window.setTimeout(() => {
      hoverCloseTimerRef.current = null;
      setHoverSlot((prev) =>
        prev?.nodeId === nodeId && prev.index === index ? null : prev,
      );
    }, 60);
  }

  useEffect(() => () => cancelHoverClose(), []);
  const state = useSWR(
    `/api/fridges/${encodeURIComponent(fridgeId)}/uptime?range=${range}${endS !== null ? `&end=${endS}` : ""}`,
    (url: string) => getJson(url, readUptime),
    {
      ...swrOptions,
      keepPreviousData: true,
      revalidateOnFocus: false,
      dedupingInterval: 60_000,
      refreshInterval: 300_000,
    },
  );
  const report = isAccessError(state.error) ? undefined : state.data;

  const hasInspected = inspectedSlot !== null;

  useEffect(() => {
    if (!hasInspected) return;
    function handleOutsidePointer(event: PointerEvent) {
      if (
        !(event.target instanceof Element) ||
        !event.target.closest("[data-uptime-bar]")
      ) {
        setPinnedEntry(null);
        setHoverSlot(null);
      }
    }
    document.addEventListener("pointerdown", handleOutsidePointer);
    return () =>
      document.removeEventListener("pointerdown", handleOutsidePointer);
  }, [hasInspected]);

  const statusText: Record<BucketStatus, string> = {
    operational: th ? "ปกติ" : "Operational",
    partial: th ? "ขาดหายบางส่วน" : "Partial outage",
    outage: th ? "ออฟไลน์" : "Offline",
    nodata: th ? "ไม่มีข้อมูล" : "No data",
  };
  const formatTime = TIME_FORMATTERS[language];
  const formatHour = HOUR_FORMATTERS[language];
  const formatDate = DATE_FORMATTERS[language];
  const percent = (value: number) => PERCENT_FORMATTERS[language].format(value);

  const bucketS =
    report?.bucketS ??
    (range === "72h" ? 3_600 : range === "24h" ? 1_200 : 300);
  const windowS = 72 * bucketS;
  const canGoPrev = Boolean(
    report && report.earliestS != null && report.startS > report.earliestS,
  );
  const canGoNext = endS !== null;
  const c0Node = report?.nodes.find((n) => n.id === "C0");
  const c0Online = c0Node
    ? c0Node.buckets.reduce((sum, b) => sum + b.online, 0)
    : 0;
  const showLastActive = Boolean(
    endS === null &&
    report?.latestActiveS != null &&
    report.latestActiveS < report.endS - 3600 &&
    c0Online < windowS * 0.05,
  );

  function shiftWindow(direction: -1 | 1) {
    if (!report) return;
    setPinnedEntry(null);
    setHoverSlot(null);
    if (direction === -1) {
      setEndS((endS ?? report.endS) - windowS);
      return;
    }
    if (endS === null) return;
    const next = endS + windowS;
    const nowS = Math.floor(Date.now() / 1000);
    setEndS(next >= nowS - 60 ? null : next);
  }

  const overall = report ? summarizeOverallStatus(report.nodes) : "collecting";
  const overallLabels = {
    operational: th ? "อุปกรณ์ทุกตัวเชื่อมต่อปกติ" : "All devices operational",
    degraded: th
      ? "พบช่วงที่สัญญาณขาดหายบางช่วง"
      : "Interruptions detected in this period",
    collecting: th ? "กำลังเก็บข้อมูลเริ่มต้น" : "Collecting history",
  };

  return (
    <Card ref={cardRef} size="sm" aria-labelledby="device-uptime-title">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="device-uptime-title"
          className="m-0 text-base font-bold tracking-tight text-foreground"
        >
          {th ? "ประวัติการเชื่อมต่อ" : "Connection history"}
        </h2>
        <SegmentedControl
          ariaLabel={th ? "ช่วงเวลา" : "Time range"}
          options={[
            { value: "6h", label: th ? "6 ชม." : "6h" },
            { value: "24h", label: th ? "24 ชม." : "24h" },
            { value: "72h", label: th ? "72 ชม." : "72h" },
          ]}
          value={range}
          onChange={(next) => {
            setRange(next);
            setPinnedEntry(null);
            setHoverSlot(null);
          }}
        />
      </div>

      {state.error && (
        <StatusAlert
          action={
            !isAccessError(state.error) && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void state.mutate().catch(() => {})}
              >
                {th ? "ลองใหม่" : "Retry"}
              </Button>
            )
          }
        >
          {report
            ? th
              ? "อัปเดตประวัติล่าสุดไม่ได้"
              : "Could not refresh connection history"
            : th
              ? "โหลดประวัติการเชื่อมต่อไม่ได้"
              : "Could not load connection history"}
        </StatusAlert>
      )}

      {!report && !state.error && (
        <div className="grid gap-3">
          <output className="sr-only">
            {th ? "กำลังโหลดประวัติ…" : "Loading connection history…"}
          </output>
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      )}

      {report && (
        <div className="grid gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label={th ? "ช่วงก่อนหน้า" : "Previous period"}
                disabled={!canGoPrev}
                onClick={() => shiftWindow(-1)}
              >
                <ChevronLeft aria-hidden="true" />
              </Button>
              <span className="px-1.5 text-xs font-medium text-muted-foreground tabular-nums">
                {`${formatDate.format(report.startS * 1000)} – ${formatDate.format(report.endS * 1000)}`}
              </span>
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label={th ? "ช่วงถัดไป" : "Next period"}
                disabled={!canGoNext}
                onClick={() => shiftWindow(1)}
              >
                <ChevronRight aria-hidden="true" />
              </Button>
            </div>
            {endS !== null ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setEndS(null);
                  setPinnedEntry(null);
                  setHoverSlot(null);
                }}
              >
                {th ? "ล่าสุด" : "Now"}
              </Button>
            ) : (
              showLastActive &&
              report.latestActiveS != null && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const nowS = Math.floor(Date.now() / 1000);
                    setEndS(
                      Math.min(
                        nowS,
                        report.latestActiveS! + Math.floor(windowS * 0.1),
                      ),
                    );
                    setPinnedEntry(null);
                    setHoverSlot(null);
                  }}
                >
                  {th ? "ช่วงล่าสุด" : "Last active"}
                </Button>
              )
            )}
          </div>

          <div
            className={cn(
              "flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold",
              BANNER_STYLES[overall].box,
            )}
          >
            <span
              className={cn(
                "size-2.5 shrink-0 rounded-full",
                BANNER_STYLES[overall].dot,
              )}
              aria-hidden="true"
            />
            <span>{overallLabels[overall]}</span>
          </div>

          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            {(["operational", "partial", "outage", "nodata"] as const).map(
              (key) => (
                <span key={key} className="inline-flex items-center gap-1.5">
                  <span
                    className={cn("size-2.5 rounded-xs", BAR_COLORS[key])}
                    aria-hidden="true"
                  />
                  {statusText[key]}
                </span>
              ),
            )}
          </div>

          <ul className="m-0 grid list-none gap-4 p-0">
            {report.nodes.map(({ id, buckets }, nodeIndex) => {
              const groupSize =
                compactMobile && buckets.length > 24
                  ? Math.ceil(buckets.length / 24)
                  : 1;
              const displayBuckets = mergeBuckets(buckets, groupSize);
              const knownTotal = buckets.reduce(
                (sum, b) => sum + b.online + b.offline,
                0,
              );
              const onlineTotal = buckets.reduce((sum, b) => sum + b.online, 0);
              const nodeWindowS = Math.max(1, report.endS - report.startS);
              const inspected =
                inspectedSlot?.nodeId === id &&
                inspectedSlot.index >= 0 &&
                inspectedSlot.index < displayBuckets.length
                  ? inspectedSlot.index
                  : null;
              const inspectedBucket: MergedBucket | null =
                inspected !== null ? (displayBuckets[inspected] ?? null) : null;
              const inspectedStart =
                inspectedBucket !== null
                  ? report.startS + inspectedBucket.startIndex * report.bucketS
                  : 0;
              const inspectedEnd =
                inspectedBucket !== null
                  ? Math.min(
                      report.endS,
                      inspectedStart +
                        inspectedBucket.bucketCount * report.bucketS,
                    )
                  : 0;
              const inspectedStatus = inspectedBucket
                ? classifyBucket(inspectedBucket)
                : null;
              const centerPct =
                inspected !== null
                  ? ((inspected + 0.5) / Math.max(1, displayBuckets.length)) *
                    100
                  : 0;

              return (
                <li key={id} className="grid gap-1.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="inline-flex items-baseline gap-1.5">
                      <strong className="text-sm font-semibold text-foreground">
                        {nodeTitle(id, language)}
                      </strong>
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {id}
                      </span>
                    </span>
                    <span className="text-sm font-semibold text-foreground tabular-nums">
                      {knownTotal === 0 ? (
                        <span className="font-normal text-muted-foreground">
                          {th ? "ยังไม่มีข้อมูล" : "No measurements"}
                        </span>
                      ) : knownTotal < 60 ? (
                        <span className="font-normal text-muted-foreground">
                          {th ? "เพิ่งเริ่มเก็บ (< 1 นาที)" : "Just started (< 1m)"}
                        </span>
                      ) : (
                        <>
                          {formatUptimePercent(
                            onlineTotal,
                            knownTotal,
                            language,
                          )}{" "}
                          <span className="font-normal text-muted-foreground">
                            {th ? "ออนไลน์" : "uptime"}
                          </span>
                        </>
                      )}
                    </span>
                  </div>

                  <div className="relative">
                    {inspected !== null &&
                      inspectedBucket &&
                      inspectedStatus && (
                        <output
                          style={
                            {
                              "--uptime-center": `${centerPct}%`,
                            } as CSSProperties
                          }
                          className={cn(
                            "pointer-events-none absolute left-uptime-popover z-20 block w-60 max-w-[calc(100vw-3rem)] rounded-lg border border-border bg-popover p-2.5 text-xs text-popover-foreground shadow-md",
                            nodeIndex === 0
                              ? "top-full mt-2"
                              : "bottom-full mb-2",
                          )}
                        >
                          <div className="flex items-center justify-between gap-2 font-semibold">
                            <span className="inline-flex items-center gap-1.5">
                              <span
                                className={cn(
                                  "size-2 shrink-0 rounded-full",
                                  BAR_COLORS[inspectedStatus],
                                )}
                                aria-hidden="true"
                              />
                              {statusText[inspectedStatus]}
                            </span>
                            {inspectedBucket.online + inspectedBucket.offline >
                              0 && (
                              <span className="tabular-nums">
                                {formatUptimePercent(
                                  inspectedBucket.online,
                                  inspectedBucket.online +
                                    inspectedBucket.offline,
                                  language,
                                )}
                              </span>
                            )}
                          </div>
                          <div className="mt-1 text-muted-foreground tabular-nums">
                            {formatTime.format(inspectedStart * 1000)} –{" "}
                            {formatHour.format(inspectedEnd * 1000)}
                          </div>
                          <div className="mt-1 flex flex-wrap gap-x-2 text-muted-foreground tabular-nums">
                            <span>
                              {th ? "ออนไลน์" : "Online"}{" "}
                              {formatDuration(inspectedBucket.online, th)}
                            </span>
                            {inspectedBucket.offline > 0 && (
                              <span>
                                · {th ? "ออฟไลน์" : "Offline"}{" "}
                                {formatDuration(inspectedBucket.offline, th)}
                              </span>
                            )}
                            {inspectedBucket.unknown > 0 && (
                              <span>
                                · {th ? "ไม่ทราบ" : "Unknown"}{" "}
                                {formatDuration(inspectedBucket.unknown, th)}
                              </span>
                            )}
                          </div>
                        </output>
                      )}

                    <fieldset
                      className={cn(
                        "m-0 flex h-11 items-stretch border-0 p-0 sm:h-10 sm:gap-0.5",
                        groupSize > 1 ? "gap-0.5" : "gap-px",
                      )}
                    >
                      <legend className="sr-only">
                        {`${nodeTitle(id, language)} (${id})`}
                      </legend>
                      {displayBuckets.map((bucket, index) => {
                        const status = classifyBucket(bucket);
                        const slotStart =
                          report.startS + bucket.startIndex * report.bucketS;
                        const known = bucket.online + bucket.offline;
                        const label = `${formatTime.format(slotStart * 1000)} · ${statusText[status]}${known > 0 ? ` (${formatUptimePercent(bucket.online, known, language)})` : ""}`;
                        const active = inspected === index;
                        const pinned =
                          pinnedSlot?.nodeId === id &&
                          pinnedSlot.index === index &&
                          index < displayBuckets.length;
                        return (
                          <button
                            key={slotStart}
                            type="button"
                            data-uptime-bar=""
                            aria-label={label}
                            aria-pressed={pinned}
                            onPointerDown={(event) => {
                              lastPointerTypeRef.current = event.pointerType;
                            }}
                            onPointerEnter={(event) => {
                              lastPointerTypeRef.current = event.pointerType;
                              if (event.pointerType === "mouse") {
                                cancelHoverClose();
                                setHoverSlot({ nodeId: id, index });
                              }
                            }}
                            onPointerLeave={(event) => {
                              if (event.pointerType === "mouse") {
                                scheduleHoverClose(id, index);
                              }
                            }}
                            onMouseEnter={() => {
                              if (lastPointerTypeRef.current !== "touch") {
                                cancelHoverClose();
                                setHoverSlot({ nodeId: id, index });
                              }
                            }}
                            onMouseLeave={() => {
                              if (lastPointerTypeRef.current !== "touch") {
                                scheduleHoverClose(id, index);
                              }
                            }}
                            onFocus={(event) => {
                              if (
                                event.currentTarget.matches(":focus-visible")
                              ) {
                                cancelHoverClose();
                                setHoverSlot({ nodeId: id, index });
                              }
                            }}
                            onBlur={() => scheduleHoverClose(id, index)}
                            onClick={() => {
                              cancelHoverClose();
                              setHoverSlot(null);
                              setPinnedEntry((prev) =>
                                prev?.nodeId === id &&
                                prev.index === index &&
                                prev.compact === compactMobile
                                  ? null
                                  : {
                                      nodeId: id,
                                      index,
                                      compact: compactMobile,
                                    },
                              );
                            }}
                            onKeyDown={(event) => {
                              if (event.key === "Escape") {
                                cancelHoverClose();
                                setPinnedEntry(null);
                                setHoverSlot(null);
                              }
                            }}
                            className={cn(
                              "min-w-0 flex-1 cursor-pointer rounded-xs border-0 p-0 transition-transform duration-150 hover:scale-y-110 focus-visible:scale-y-110 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring",
                              BAR_COLORS[status],
                              active && "scale-y-110 ring-2 ring-ring/60",
                            )}
                          />
                        );
                      })}
                    </fieldset>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs text-muted-foreground tabular-nums">
                    <span className="shrink-0">
                      {endS !== null
                        ? formatTime.format(report.startS * 1000)
                        : range === "6h"
                          ? th
                            ? "6 ชม. ที่แล้ว"
                            : "6h ago"
                          : range === "24h"
                            ? th
                              ? "24 ชม. ที่แล้ว"
                              : "24h ago"
                            : th
                              ? "72 ชม. ที่แล้ว"
                              : "72h ago"}
                    </span>
                    <span
                      className="hidden h-px min-w-4 flex-1 bg-border sm:block"
                      aria-hidden="true"
                    />
                    {knownTotal >= 60 && (
                      <span className="min-w-0">
                        {th ? "มีข้อมูล" : "Coverage"}{" "}
                        {percent(knownTotal / nodeWindowS)} ·{" "}
                        {formatDuration(knownTotal, th)}
                      </span>
                    )}
                    <span
                      className="hidden h-px min-w-4 flex-1 bg-border sm:block"
                      aria-hidden="true"
                    />
                    <span className="shrink-0">
                      {endS !== null
                        ? formatTime.format(report.endS * 1000)
                        : th
                          ? "ตอนนี้"
                          : "Now"}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </Card>
  );
}
