import { Link } from "react-router-dom";
import { StatusAlert } from "@/components/status-alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { words } from "@/i18n/words";
import { localTimestamp } from "@/lib/format";
import type { DoorEvent, Language } from "@/lib/types";
import { cn } from "@/lib/utils";

function doorStatusLabel(
  status: DoorEvent["status"],
  language: Language,
): string {
  const t = words[language];
  const key = ("door_" + status) as keyof typeof t;
  return t[key] ?? status;
}

export function DoorEventsSection({
  fridgeId,
  doorEvents,
  language,
  headingLevel,
  error,
  onRetry,
}: {
  fridgeId?: string;
  error?: boolean;
  onRetry?: () => void;
  doorEvents: DoorEvent[] | null;
  language: Language;
  headingLevel: 2 | 4;
}) {
  const th = language === "th";
  const t = words[language];
  const Heading = headingLevel === 4 ? "h4" : "h2";
  return (
    <Card
      className="flex flex-col gap-3 p-4 sm:p-5"
      aria-labelledby="door-title"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <Heading
          id="door-title"
          className="m-0 text-base font-bold tracking-tight text-foreground"
        >
          {t.doorEvents}
        </Heading>
        {fridgeId && (
          <Link
            className={buttonVariants({ variant: "outline", size: "sm" })}
            to={
              "/fridges/" +
              encodeURIComponent(fridgeId) +
              "/monitoring/history?kind=door"
            }
          >
            {th ? "ดูประวัติ" : "View history"}
          </Link>
        )}
      </div>
      {error && (
        <StatusAlert
          action={
            onRetry && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onRetry}
              >
                {th ? "ลองใหม่" : "Retry"}
              </Button>
            )
          }
        >
          {th ? "อัปเดตประวัติประตูไม่ได้" : "Could not refresh door history"}
        </StatusAlert>
      )}
      {!doorEvents ? (
        error ? null : (
          <div className="grid gap-2">
            <output className="sr-only">{t.loading}</output>
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        )
      ) : doorEvents.length === 0 ? (
        <p className="m-0 text-sm text-muted-foreground">{t.emptyDoorEvents}</p>
      ) : (
        <ul className="m-0 grid list-none gap-2 p-0">
          {doorEvents.slice(0, 3).map((event) => {
            const isAlert =
              event.status !== "SUCCESS" && event.status !== "CLOSING";
            return (
              <li
                key={`${event.nodeId}-${event.timestampS}-${event.status}`}
                className={cn(
                  "flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2.5",
                  isAlert
                    ? "border-bad-border bg-bad-surface text-bad-ink"
                    : "border-border/80 bg-muted/35 text-foreground",
                )}
              >
                <div className="flex items-center gap-2">
                  <strong className="text-sm font-semibold">
                    {doorStatusLabel(event.status, language)}
                  </strong>
                  <Badge
                    variant={isAlert ? "expired" : "neutral"}
                    className="font-mono text-xs"
                  >
                    {event.nodeId}
                  </Badge>
                </div>
                <time
                  className={cn(
                    "text-xs tabular-nums",
                    isAlert ? "text-bad-ink/85" : "text-muted-foreground",
                  )}
                  dateTime={new Date(event.timestampS * 1000).toISOString()}
                >
                  {localTimestamp(event.timestampS, language)}
                </time>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
