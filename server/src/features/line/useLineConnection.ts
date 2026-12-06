import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useConfirm } from "@/components/confirmation";
import { ApiRequestError } from "@/lib/api";
import type { Language } from "@/lib/types";
import {
  lineAction,
  parsePairing,
  readStoredPairing,
  useLineStatus,
  writeStoredPairing,
} from "./line-data";

export function useLineConnection({
  language,
  fridgeId,
  fridgeName,
  manage = true,
}: {
  language: Language;
  fridgeId?: string;
  fridgeName?: string;
  manage?: boolean;
}) {
  const th = language === "th";
  const url = fridgeId
    ? `/api/fridges/${encodeURIComponent(fridgeId)}/line`
    : "/api/me/line";
  const [code, setCode] = useState<{
    code: string;
    expires_at_s: number;
  } | null>(() => readStoredPairing(url));
  const [clock, setClock] = useState(() => Date.now());
  const status = useLineStatus(
    url,
    Boolean(code && code.expires_at_s * 1000 > clock),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const confirm = useConfirm();
  const data = status.data;
  const visibleCode = data?.linked ? null : code;
  const seconds = visibleCode
    ? Math.max(0, visibleCode.expires_at_s - Math.floor(clock / 1000))
    : 0;
  const isCodeActive = Boolean(visibleCode && seconds > 0);

  useEffect(() => {
    if (data?.linked) {
      writeStoredPairing(url, null);
    }
  }, [data?.linked, url]);

  useEffect(() => {
    if (!isCodeActive) return;
    const timer = setInterval(() => setClock(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [isCodeActive]);

  async function action(kind: "pair" | "test" | "disconnect") {
    if (busy) return;
    if (
      kind === "disconnect" &&
      !(await confirm(
        th
          ? "ตัดการเชื่อมต่อ LINE? คำขอแจ้งเตือนที่ค้างอยู่จะถูกยกเลิก"
          : "Disconnect LINE and cancel pending notifications?",
        th ? "ตัดการเชื่อมต่อ" : "Disconnect",
      ))
    ) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const response = await lineAction(
        kind === "disconnect" ? url : `${url}/${kind}`,
        kind === "disconnect" ? "DELETE" : "POST",
      );
      if (kind === "pair") {
        const next = parsePairing(response);
        writeStoredPairing(url, next);
        setCode(next);
        setClock(Date.now());
      } else if (kind === "disconnect") {
        writeStoredPairing(url, null);
        setCode(null);
        toast.success(th ? "ตัดการเชื่อมต่อแล้ว" : "LINE disconnected");
      } else {
        const result =
          response && typeof response === "object" && "status" in response
            ? response.status
            : "queued";
        if (result === "failed") {
          setError(
            th
              ? "ส่งทดสอบไม่สำเร็จ ตรวจการเชื่อมต่อ LINE แล้วลองใหม่"
              : "Test failed. Check your LINE connection and try again.",
          );
        } else {
          toast.success(
            result === "accepted"
              ? th
                ? "LINE รับคำขอแล้ว โปรดตรวจแชท"
                : "LINE accepted the request. Check your chat."
              : th
                ? "กำลังส่งข้อความทดสอบไปที่ LINE"
                : "Sending test message to LINE.",
          );
        }
        return;
      }
      await status.mutate();
    } catch (err) {
      setError(
        err instanceof ApiRequestError && err.status === 429
          ? th
            ? "ทำรายการถี่เกินไป กรุณารอสักครู่แล้วลองใหม่"
            : "Too many requests. Wait before trying again."
          : th
            ? "ทำรายการไม่สำเร็จ กรุณาลองใหม่"
            : "This action failed. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return {
    th,
    fridgeId,
    fridgeName,
    manage,
    code: visibleCode,
    seconds,
    busy,
    error,
    status,
    data,
    action,
  };
}

export type LineView = ReturnType<typeof useLineConnection>;
