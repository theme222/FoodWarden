import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import useSWR from "swr";
import { StatusAlert } from "@/components/status-alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { getJson, swrOptions } from "@/lib/api";
import type { Language } from "@/lib/types";
import {
  ACTIVITY_KINDS,
  parseActivityPage,
  type ActivityKind,
} from "./activity-parser";
import { ActivityPagination, ActivityTable } from "./ActivityTable";

function ActivityResults({
  fridgeId,
  kind,
  date,
  language,
}: {
  fridgeId: string;
  kind: ActivityKind;
  date: string;
  language: Language;
}) {
  const th = language === "th";
  const [cursors, setCursors] = useState<string[]>([]);
  const cursor = cursors.at(-1);
  const query = new URLSearchParams({ kind });
  if (date) query.set("date", date);
  if (cursor) query.set("before", cursor);
  const state = useSWR(
    "/api/fridges/" +
      encodeURIComponent(fridgeId) +
      "/activity?" +
      query.toString(),
    (url: string) => getJson(url, (value) => parseActivityPage(value, kind)),
    swrOptions,
  );
  const next = state.data?.next ?? null;

  return (
    <>
      {state.error && (
        <StatusAlert
          action={
            <Button size="sm" type="button" onClick={() => void state.mutate()}>
              {th ? "ลองใหม่" : "Retry"}
            </Button>
          }
        >
          {th ? "โหลดประวัติไม่ได้" : "Could not load activity"}
        </StatusAlert>
      )}
      {state.isLoading && (
        <div className="grid gap-2">
          <output className="sr-only">{th ? "กำลังโหลด…" : "Loading…"}</output>
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      )}
      <ActivityPagination
        language={language}
        pageNumber={cursors.length + 1}
        hasPrev={Boolean(cursor)}
        hasNext={Boolean(next)}
        onPrev={() => setCursors(cursors.slice(0, -1))}
        onNext={() => {
          if (next) setCursors([...cursors, next]);
        }}
      />
      {state.data && (
        <ActivityTable rows={state.data.rows} kind={kind} language={language} />
      )}
    </>
  );
}

export function Activity({
  fridgeId,
  language,
}: {
  fridgeId: string;
  language: Language;
}) {
  const th = language === "th";
  const [params, setParams] = useSearchParams();
  const rawDate = params.get("date") ?? "";
  const parsedDate = Date.parse(rawDate);
  const date =
    /^\d{4}-\d{2}-\d{2}$/.test(rawDate) &&
    Number.isFinite(parsedDate) &&
    new Date(parsedDate).toISOString().slice(0, 10) === rawDate
      ? rawDate
      : "";
  function updateFilter(key: "kind" | "date", value: string) {
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: true },
    );
  }
  const kind =
    ACTIVITY_KINDS.find((value) => value === params.get("kind")) ?? "inventory";
  const labels = th
    ? { inventory: "อาหาร", door: "ประตู", sensor: "เซนเซอร์" }
    : { inventory: "Food", door: "Door", sensor: "Sensors" };

  return (
    <section className="chart-page">
      <div className="page-head">
        <h1>{th ? "ประวัติ" : "Activity history"}</h1>
        {kind === "sensor" && (
          <Link
            className="btn sm"
            to={{
              pathname:
                "/fridges/" + encodeURIComponent(fridgeId) + "/monitoring",
              search: params.toString(),
            }}
          >
            {th ? "ดูกราฟ" : "View charts"}
          </Link>
        )}
      </div>
      <div className="chart-filters">
        <label>
          {th ? "ประเภท" : "Type"}
          <select
            value={kind}
            onChange={(event) => updateFilter("kind", event.target.value)}
          >
            {ACTIVITY_KINDS.map((value) => (
              <option key={value} value={value}>
                {labels[value]}
              </option>
            ))}
          </select>
        </label>
        <label>
          {th ? "วันที่ (ไม่ระบุ = ทุกวัน)" : "Date (blank for all days)"}
          <Input
            type="date"
            value={date}
            onChange={(event) => updateFilter("date", event.target.value)}
          />
        </label>
      </div>
      {kind === "inventory" && (
        <p className="small">
          {th
            ? "แสดงการเปลี่ยนแปลงหลังเปิดใช้การบันทึกประวัติ"
            : "Shows changes recorded after activity logging was enabled."}
        </p>
      )}
      <ActivityResults
        key={JSON.stringify([fridgeId, kind, date])}
        {...{ fridgeId, kind, date, language }}
      />
    </section>
  );
}
