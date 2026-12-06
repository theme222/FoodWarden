import { useRef, useState } from "react";
import { toast } from "sonner";
import { formatResponseBody } from "./simulator-helpers";

export interface SimulatorLogEntry {
  id: string;
  timeS: number;
  endpoint: string;
  status: number | null;
  ok: boolean;
  responseText: string;
}

export interface SimulatorRequestSpec {
  endpoint: string;
  payload: unknown;
  headers?: Record<string, string>;
}

export function useSimulatorSender(
  gatewayToken: string,
  th: boolean,
  onSuccess?: () => void,
) {
  const busyRef = useRef(false);
  const [busy, setBusy] = useState(false);
  const [lastResult, setLastResult] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);
  const [logs, setLogs] = useState<SimulatorLogEntry[]>([]);

  function appendLog(
    endpoint: string,
    status: number | null,
    ok: boolean,
    responseText: string,
  ) {
    setLogs((previous) => [
      {
        id: crypto.randomUUID(),
        timeS: Math.floor(Date.now() / 1000),
        endpoint,
        status,
        ok,
        responseText,
      },
      ...previous.slice(0, 19),
    ]);
  }

  async function executeRequest(
    endpoint: string,
    payload: unknown,
    extraHeaders?: Record<string, string>,
  ): Promise<{ ok: boolean; status: number | null }> {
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
      const { ok, status } = res;
      const responseText = await res
        .text()
        .catch(() =>
          th ? "อ่านข้อมูลตอบกลับไม่ได้" : "Could not read the response body",
        );
      const formatted = formatResponseBody(responseText);
      setLastResult({
        ok,
        text: `${status} POST ${endpoint}\n${formatted}`,
      });
      appendLog(endpoint, status, ok, formatted);
      return { ok, status };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setLastResult({
        ok: false,
        text: `ERR POST ${endpoint}\n${message}`,
      });
      appendLog(endpoint, null, false, message);
      return { ok: false, status: null };
    }
  }

  async function send(
    endpoint: string,
    payload: unknown,
    extraHeaders?: Record<string, string>,
  ): Promise<boolean> {
    if (busyRef.current) return false;
    busyRef.current = true;
    setBusy(true);
    try {
      const result = await executeRequest(endpoint, payload, extraHeaders);
      if (result.ok) {
        onSuccess?.();
        toast.success(
          th ? "ส่งข้อมูลจำลองไปยัง Gateway API แล้ว" : "Simulated payload sent",
        );
      } else {
        toast.error(
          result.status !== null
            ? th
              ? `ส่งข้อมูลไม่สำเร็จ (HTTP ${result.status})`
              : `Request failed (HTTP ${result.status})`
            : th
              ? "เชื่อมต่อ API ไม่สำเร็จ"
              : "Network request failed",
        );
      }
      return result.ok;
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  async function runScenario(
    requests: readonly SimulatorRequestSpec[],
    successMessage: string,
  ): Promise<boolean> {
    if (busyRef.current || !requests.length) return false;
    busyRef.current = true;
    setBusy(true);
    let passed = 0;
    try {
      for (const req of requests) {
        const result = await executeRequest(
          req.endpoint,
          req.payload,
          req.headers,
        );
        if (result.ok) passed++;
      }
      if (passed > 0) onSuccess?.();
      if (passed === requests.length) {
        toast.success(successMessage);
        return true;
      }
      toast.error(
        th
          ? `รันชุดคำสั่งสำเร็จ ${passed}/${requests.length} รายการ`
          : `Completed ${passed}/${requests.length} scenario requests`,
      );
      return false;
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  function reportInvalid(message: string) {
    toast.error(message);
    setLastResult({ ok: false, text: message });
  }

  function clearLogs() {
    setLogs([]);
  }

  return {
    busy,
    lastResult,
    logs,
    clearLogs,
    send,
    runScenario,
    reportInvalid,
  };
}

export type SimulatorSender = ReturnType<typeof useSimulatorSender>;
