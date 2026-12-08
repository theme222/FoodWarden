import {
  BellRing,
  Check,
  MessageCircle,
  RotateCcw,
  Send,
  Unplug,
} from "lucide-react";
import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { StatusAlert } from "@/components/status-alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { LinePairingSteps } from "./LinePairingSteps";
import { useLineConnection } from "./useLineConnection";
import type { LineView } from "./useLineConnection";

function lineConnectionText(
  th: boolean,
  fridgeId?: string,
  fridgeName?: string,
) {
  if (fridgeId) {
    return th
      ? {
          title: "LINE ของครอบครัว",
          label: "LINE ของตู้เย็น",
          description: fridgeName
            ? `แจ้งเรื่องประตู อุณหภูมิ และสรุปอาหารของตู้ "${fridgeName}" ไปยังแชทที่ครอบครัวเลือก`
            : "แจ้งเรื่องประตู อุณหภูมิ และสรุปอาหารไปยังแชทที่ครอบครัวเลือก",
        }
      : {
          title: "Family LINE",
          label: "Fridge LINE",
          description: fridgeName
            ? `Send fridge alerts for "${fridgeName}" to your chosen family chat.`
            : "Send fridge alerts to your chosen family chat.",
        };
  }
  return th
    ? {
        title: "LINE ส่วนตัวของฉัน",
        label: "LINE ส่วนตัวของฉัน",
        description:
          "การเชื่อมต่อนี้เป็นของคุณเท่านั้น สมาชิกคนอื่นมี LINE และการตั้งค่าของตัวเอง",
      }
    : {
        title: "My LINE",
        label: "My LINE",
        description:
          "Only your account uses this connection. Everyone has their own settings.",
      };
}

function LineConnectionHeading({ view }: { view: LineView }) {
  const { th, fridgeId, fridgeName, data } = view;
  const text = lineConnectionText(th, fridgeId, fridgeName);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-3">
          <span
            className="grid size-10 shrink-0 place-items-center rounded-xl bg-line-brand text-white"
            aria-hidden="true"
          >
            <MessageCircle size={20} />
          </span>
          <h2 className="m-0 text-base font-bold text-foreground">
            {text.title}
          </h2>
        </div>
        <Badge variant={data?.linked ? "fresh" : "neutral"}>
          {data?.linked ? (
            <>
              <Check size={15} aria-hidden="true" />
              {th ? "เชื่อมต่อแล้ว" : "Connected"}
            </>
          ) : th ? (
            "ยังไม่เชื่อมต่อ"
          ) : (
            "Not connected"
          )}
        </Badge>
      </div>
      <p className="m-0 text-sm leading-relaxed text-muted-foreground">
        {text.description}
      </p>
    </div>
  );
}

function LinkedLineActions({ view }: { view: LineView }) {
  const { th, fridgeId, manage, busy, action } = view;
  if (!manage) return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {fridgeId && (
        <Button
          type="button"
          variant="primary"
          disabled={busy}
          onClick={() => void action("alert-now")}
        >
          <BellRing size={16} aria-hidden="true" />
          {th ? "ส่งแจ้งเตือนค่าจริงตอนนี้" : "Send live alert now"}
        </Button>
      )}
      <Button
        type="button"
        variant="secondary"
        disabled={busy}
        onClick={() => void action("test")}
      >
        <Send size={16} aria-hidden="true" />
        {th ? "ส่งข้อความทดสอบ" : "Send test"}
      </Button>
      <Button
        type="button"
        variant="dangerGhost"
        disabled={busy}
        onClick={() => void action("disconnect")}
      >
        <Unplug size={16} aria-hidden="true" />
        {th ? "ตัดการเชื่อมต่อ" : "Disconnect"}
      </Button>
    </div>
  );
}

function LineConnectionBody({ view }: { view: LineView }) {
  const { th, data, manage } = view;
  if (!data)
    return (
      <div className="grid gap-2">
        <output className="sr-only">{th ? "กำลังโหลด…" : "Loading…"}</output>
        <Skeleton className="h-16 w-full" />
      </div>
    );
  if (!data.ready) {
    return (
      <div className="rounded-xl border border-border/80 bg-muted/35 p-4">
        <p className="m-0 text-sm leading-relaxed text-muted-foreground">
          {th
            ? "ผู้ดูแลยังไม่ได้เปิดใช้งาน LINE สำหรับระบบนี้ คุณสามารถตั้งค่าการแจ้งเตือนรอไว้ได้"
            : "LINE has not been enabled by the administrator yet. You can still save your preferences."}
        </p>
      </div>
    );
  }
  if (data.linked) return <LinkedLineActions view={view} />;
  if (!manage) return null;
  return <LinePairingSteps view={view} />;
}

function LineConnectionSection(props: Parameters<typeof useLineConnection>[0]) {
  const view = useLineConnection(props);
  const { th, fridgeId, fridgeName, error, status } = view;
  const section = useRef<HTMLElement>(null);
  const { hash } = useLocation();
  useEffect(() => {
    if (hash !== "#line-connection") return;
    section.current?.scrollIntoView();
    section.current?.focus({ preventScroll: true });
  }, [hash]);
  return (
    <section
      ref={section}
      id="line-connection"
      tabIndex={-1}
      className="flex scroll-mt-20 flex-col gap-3 rounded-xl border border-border bg-card p-4 text-card-foreground shadow-xs outline-none sm:p-5"
      aria-label={lineConnectionText(th, fridgeId, fridgeName).label}
    >
      <LineConnectionHeading view={view} />
      {error && <StatusAlert>{error}</StatusAlert>}
      {status.error && (
        <StatusAlert
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void status.mutate()}
            >
              <RotateCcw size={15} aria-hidden="true" />
              {th ? "ลองใหม่" : "Retry"}
            </Button>
          }
        >
          {th ? "โหลดสถานะไม่สำเร็จ" : "Could not load connection status"}
        </StatusAlert>
      )}
      <LineConnectionBody view={view} />
    </section>
  );
}

export function LineConnection(props: Parameters<typeof useLineConnection>[0]) {
  return <LineConnectionSection key={props.fridgeId ?? "me"} {...props} />;
}
