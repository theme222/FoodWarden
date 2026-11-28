import { FlaskConical } from "lucide-react";
import { useState } from "react";
import useSWR from "swr";
import { StatusAlert } from "@/components/status-alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { words } from "@/i18n/words";
import { getJson, isAccessError, swrOptions } from "@/lib/api";
import { readFridgeSettings } from "@/lib/parsers";
import type { Language } from "@/lib/types";
import { cn } from "@/lib/utils";
import { DoorSimulatorSection } from "./DoorSimulatorSection";
import { InventorySimulatorSection } from "./InventorySimulatorSection";
import { RawJsonSimulatorSection } from "./RawJsonSimulatorSection";
import { initialSimEnabled, STORAGE_KEY } from "./simulator-helpers";
import { StatusSimulatorSection } from "./StatusSimulatorSection";
import { TelemetrySimulatorSection } from "./TelemetrySimulatorSection";
import { useSimulatorSender } from "./useSimulatorSender";

function simulatorChromeText(th: boolean, enabled: boolean) {
  if (th) {
    return {
      title: "โหมดจำลองข้อมูลจาก Gateway (Simulator Flag)",
      badge: enabled ? "เปิดอยู่" : "ปิดอยู่",
      description:
        "จำลองการส่งค่าจาก Raspberry Pi Gateway เข้า API จริงด้วยโทเคนของตู้เย็นนี้ เพื่อทดสอบกราฟ สถานะอุปกรณ์ รายการอาหาร และแจ้งเตือน LINE (เปิดอัตโนมัติด้วย ?sim=1 ได้)",
      toggle: enabled
        ? "ปิดโหมดจำลองข้อมูล Gateway"
        : "เปิดโหมดจำลองข้อมูล Gateway (Simulator Flag)",
    };
  }
  return {
    title: "Gateway Data Simulator (Flag)",
    badge: enabled ? "Enabled" : "Off",
    description:
      "Send custom Gateway payloads using this fridge's Bearer token to test charts, device status, inventory, and real LINE alerts (or open with ?sim=1).",
    toggle: enabled ? "Hide Gateway Simulator" : "Enable Gateway Simulator",
  };
}

export function GatewaySimulator({
  fridgeId,
  gatewayToken,
  language,
  defaultOpen = false,
}: {
  fridgeId: string;
  gatewayToken: string;
  language: Language;
  defaultOpen?: boolean;
}) {
  const th = language === "th";
  const [enabled, setEnabled] = useState(
    () => Boolean(defaultOpen) || initialSimEnabled(),
  );
  const sender = useSimulatorSender(gatewayToken, th);
  const copy = simulatorChromeText(th, enabled);

  function toggleFlag() {
    const next = !enabled;
    setEnabled(next);
    try {
      localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
    } catch {
      /* Ignore storage failure */
    }
  }

  return (
    <Card
      className="mx-auto flex w-full max-w-3xl min-w-0 flex-col gap-4 p-4 sm:p-5"
      aria-labelledby="sim-title"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <h2
          id="sim-title"
          className="m-0 flex min-w-0 items-center gap-2 text-base font-bold text-foreground sm:text-lg"
        >
          <FlaskConical
            size={20}
            className="shrink-0 text-leaf"
            aria-hidden="true"
          />{" "}
          <span className="min-w-0 wrap-break-word">{copy.title}</span>
        </h2>
        <Badge variant={enabled ? "fresh" : "neutral"}>{copy.badge}</Badge>
      </div>
      <p className="m-0 text-sm leading-relaxed text-muted-foreground">
        {copy.description}
      </p>
      <div>
        <Button
          type="button"
          variant="secondary"
          className="h-auto min-h-10 max-w-full shrink py-2 whitespace-normal"
          aria-expanded={enabled}
          onClick={toggleFlag}
        >
          {copy.toggle}
        </Button>
      </div>
      {enabled && (
        <div className="flex min-w-0 flex-col gap-4">
          <TelemetrySimulatorSection sender={sender} th={th} />
          <DoorSimulatorSection sender={sender} th={th} />
          <StatusSimulatorSection sender={sender} th={th} />
          <InventorySimulatorSection
            fridgeId={fridgeId}
            sender={sender}
            th={th}
            language={language}
          />
          <RawJsonSimulatorSection
            fridgeId={fridgeId}
            sender={sender}
            th={th}
          />
          {sender.lastResult && (
            <output
              className={cn(
                "block max-w-full rounded-xl border p-3.5",
                sender.lastResult.ok
                  ? "border-fresh-border bg-fresh-surface text-fresh-ink"
                  : "border-bad-border bg-bad-surface text-bad-ink",
              )}
            >
              <pre className="m-0 max-w-full overflow-x-auto font-mono text-xs break-words whitespace-pre-wrap">
                {sender.lastResult.text}
              </pre>
            </output>
          )}
        </div>
      )}
    </Card>
  );
}

export function GatewaySimulatorPage({
  fridgeId,
  language,
}: {
  fridgeId: string;
  language: Language;
}) {
  const t = words[language];
  const state = useSWR(
    `/api/fridges/${encodeURIComponent(fridgeId)}/settings`,
    (url) => getJson(url, readFridgeSettings),
    swrOptions,
  );
  if (state.isLoading)
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
        <output className="sr-only">{t.loading}</output>
        <Skeleton className="h-32 w-full" />
      </div>
    );
  if (isAccessError(state.error) || !state.data)
    return <StatusAlert>{t.failed}</StatusAlert>;
  return (
    <GatewaySimulator
      fridgeId={fridgeId}
      gatewayToken={state.data.gatewayToken}
      language={language}
      defaultOpen
    />
  );
}
