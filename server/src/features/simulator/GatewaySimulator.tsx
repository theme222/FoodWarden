import { useState } from "react";
import { FlaskConical } from "lucide-react";
import useSWR from "swr";
import { StatusAlert } from "@/components/status-alert";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { words } from "@/i18n/words";
import { getJson, isAccessError, swrOptions } from "@/lib/api";
import { readFridgeSettings } from "@/lib/parsers";
import type { Language } from "@/lib/types";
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
    <section
      className="surface settings-card gateway-simulator"
      aria-labelledby="sim-title"
    >
      <div className="page-head">
        <h2 id="sim-title" className="flex items-center gap-2">
          <FlaskConical aria-hidden="true" /> {copy.title}
        </h2>
        <Badge variant={enabled ? "fresh" : "neutral"}>{copy.badge}</Badge>
      </div>
      <p className="small">{copy.description}</p>
      <div className="form-actions">
        <button
          type="button"
          className="secondary"
          aria-expanded={enabled}
          onClick={toggleFlag}
        >
          {copy.toggle}
        </button>
      </div>
      {enabled && (
        <>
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
              className={`sim-output block max-w-full overflow-x-auto font-mono break-words whitespace-pre-wrap ${sender.lastResult.ok ? "ok" : "err"}`}
            >
              {sender.lastResult.text}
            </output>
          )}
        </>
      )}
    </section>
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
      <div className="gateway-simulator">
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
