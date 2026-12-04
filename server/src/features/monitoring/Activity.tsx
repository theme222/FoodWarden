import { useId, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import useSWR from "swr";
import { StatusAlert } from "@/components/status-alert";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { getJson, swrOptions } from "@/lib/api";
import { expiryLabel } from "@/lib/format";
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
            <Button
              variant="outline"
              size="sm"
              type="button"
              disabled={state.isValidating}
              onClick={() => void state.mutate().catch(() => {})}
            >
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
  const filterId = useId();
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
    <section className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <h1 className="m-0 text-xl font-bold tracking-tight text-foreground sm:text-2xl">
          {th ? "ประวัติ" : "Activity history"}
        </h1>
        {kind === "sensor" && (
          <Link
            className={buttonVariants({ variant: "outline", size: "sm" })}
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
      <Card size="compact" className="flex-row flex-wrap items-end">
        <div className="flex min-w-[9rem] flex-1 flex-col gap-1.5 sm:flex-none">
          <Label
            htmlFor={`${filterId}-kind`}
            className="text-xs font-semibold text-muted-foreground"
          >
            {th ? "ประเภท" : "Type"}
          </Label>
          <Select
            value={kind}
            onValueChange={(next) => {
              if (next) updateFilter("kind", next);
            }}
          >
            <SelectTrigger
              id={`${filterId}-kind`}
              aria-label={th ? "ประเภท" : "Type"}
              className="w-full justify-between sm:w-40"
            >
              <SelectValue>{labels[kind]}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {ACTIVITY_KINDS.map((value) => (
                <SelectItem key={value} value={value}>
                  {labels[value]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex min-w-[11rem] flex-1 flex-col gap-1.5 sm:flex-none">
          <Label
            htmlFor={`${filterId}-date`}
            className="text-xs font-semibold text-muted-foreground"
          >
            {th ? "วันที่ (ไม่ระบุ = ทุกวัน)" : "Date (blank for all days)"}
          </Label>
          <Input
            id={`${filterId}-date`}
            type="date"
            className="sm:w-48"
            value={date}
            onChange={(event) => updateFilter("date", event.target.value)}
          />
          {date && (
            <p className="m-0 text-xs text-muted-foreground">
              {th
                ? `ตรงกับ ${expiryLabel(date, "th")}`
                : expiryLabel(date, "en")}
            </p>
          )}
        </div>
      </Card>
      {kind === "inventory" && (
        <p className="m-0 text-xs text-muted-foreground">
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
