import { Link } from "react-router-dom";
import { StatusAlert } from "@/components/status-alert";
import { Skeleton } from "@/components/ui/skeleton";
import { words } from "@/i18n/words";
import { localTimestamp } from "@/lib/format";
import type { DoorEvent, Language } from "@/lib/types";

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
    <section className="panel flex flex-col gap-3" aria-labelledby="door-title">
      <div className="page-head">
        <Heading id="door-title">{t.doorEvents}</Heading>
        {fridgeId && (
          <Link
            className="btn sm"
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
              <button type="button" className="btn sm" onClick={onRetry}>
                {th ? "ลองใหม่" : "Retry"}
              </button>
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
        <p className="sub">{t.emptyDoorEvents}</p>
      ) : (
        <ul className="door-list">
          {doorEvents.slice(0, 3).map((event) => {
            const isAlert =
              event.status !== "SUCCESS" && event.status !== "CLOSING";
            return (
              <li
                key={`${event.nodeId}-${event.timestampS}-${event.status}`}
                className={isAlert ? "door-item door-alert" : "door-item"}
              >
                <div className="flex items-center gap-2">
                  <strong>{doorStatusLabel(event.status, language)}</strong>
                  <span className="tn-id">{event.nodeId}</span>
                </div>
                <time
                  className="small num"
                  dateTime={new Date(event.timestampS * 1000).toISOString()}
                >
                  {localTimestamp(event.timestampS, language)}
                </time>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
