import { useState } from "react";
import { toast } from "sonner";
import { formatResponseBody } from "./simulator-helpers";

export function useSimulatorSender(gatewayToken: string, th: boolean) {
  const [busy, setBusy] = useState(false);
  const [lastResult, setLastResult] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  async function send(
    endpoint: string,
    payload: unknown,
    extraHeaders?: Record<string, string>,
  ): Promise<boolean> {
    if (busy) return false;
    setBusy(true);
    try {
      const bodyText =
        typeof payload === "string" ? payload : JSON.stringify(payload);
      const res = await fetch(endpoint, {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${gatewayToken}`,
          ...extraHeaders,
        },
        body: bodyText,
      });
      if (!res.ok) {
        const errorBody = formatResponseBody(await res.text());
        setLastResult({
          ok: false,
          text: `${res.status} POST ${endpoint}\n${errorBody}`,
        });
        toast.error(
          th
            ? `ส่งข้อมูลไม่สำเร็จ (HTTP ${res.status})`
            : `Request failed (HTTP ${res.status})`,
        );
        return false;
      }
      const okBody = formatResponseBody(await res.text());
      setLastResult({
        ok: true,
        text: `${res.status} POST ${endpoint}\n${okBody}`,
      });
      toast.success(
        th ? "ส่งข้อมูลจำลองไปยัง Gateway API แล้ว" : "Simulated payload sent",
      );
      return true;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setLastResult({
        ok: false,
        text: `ERR POST ${endpoint}\n${message}`,
      });
      toast.error(th ? "เชื่อมต่อ API ไม่สำเร็จ" : "Network request failed");
      return false;
    } finally {
      setBusy(false);
    }
  }

  function reportInvalid(message: string) {
    toast.error(message);
    setLastResult({ ok: false, text: message });
  }

  return { busy, lastResult, send, reportInvalid };
}

export type SimulatorSender = ReturnType<typeof useSimulatorSender>;
