import { FlaskConical } from "lucide-react";
import { useState } from "react";
import useSWR from "swr";
import { StatusAlert } from "@/components/status-alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { FridgeRoomState } from "@/features/fridges/useFridgeRoom";
import { words } from "@/i18n/words";
import { getJson, isAccessError, swrOptions } from "@/lib/api";
import { readFridgeSettings } from "@/lib/parsers";
import type { Language } from "@/lib/types";
import { cn } from "@/lib/utils";
import { DoorSimulatorSection } from "./DoorSimulatorSection";
import { InventorySimulatorSection } from "./InventorySimulatorSection";
import { RawJsonSimulatorSection } from "./RawJsonSimulatorSection";
import { initialSimEnabled, STORAGE_KEY } from "./simulator-helpers";
import { SimulatorLivePreview } from "./SimulatorLivePreview";
import { SimulatorScenarioBar } from "./SimulatorScenarioBar";
import { StatusSimulatorSection } from "./StatusSimulatorSection";
import { TelemetrySimulatorSection } from "./TelemetrySimulatorSection";
import { useSimulatorSender } from "./useSimulatorSender";

function simulatorChromeText(th: boolean, enabled: boolean) {
  if (th) {
    return {
      title: "สตูดิโอจำลอง Gateway และสาธิตสด",
      badge: enabled ? "เปิดอยู่" : "ปิดอยู่",
      description:
        "สั่งจำลองค่าเซนเซอร์ ประตู อุปกรณ์ อาหาร และดูผลอัปเดตสดคู่กันแบบ 2 หน้าจอ (ซ้าย: ตัวอย่างหน้าจอจริง · ขวา: แผงควบคุม)",
      toggle: enabled
        ? "ปิดโหมดจำลองข้อมูล Gateway"
        : "เปิดโหมดจำลองข้อมูล Gateway (Simulator Flag)",
    };
  }
  return {
    title: "Gateway Demo & Simulator Studio",
    badge: enabled ? "Enabled" : "Off",
    description:
      "Trigger sensors, door events, device heartbeats, and food check-in/out from UI controls while watching live updates side-by-side.",
    toggle: enabled ? "Hide Gateway Simulator" : "Enable Gateway Simulator",
  };
}

export function GatewaySimulator({
  fridgeId,
  fridgeName,
  gatewayToken,
  room,
  language,
  defaultOpen = false,
}: {
  fridgeId: string;
  fridgeName?: string;
  gatewayToken: string;
  room?: FridgeRoomState;
  language: Language;
  defaultOpen?: boolean;
}) {
  const th = language === "th";
  const [enabled, setEnabled] = useState(
    () => Boolean(defaultOpen) || initialSimEnabled(),
  );
  const sender = useSimulatorSender(gatewayToken, th, room?.reloadAll);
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
    <div
      data-slot="simulator-workspace"
      className="flex min-w-0 flex-col gap-5"
    >
      <Card size="sm" className="w-full min-w-0" aria-labelledby="sim-title">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <FlaskConical
              size={20}
              className="shrink-0 text-leaf"
              aria-hidden="true"
            />
            <h2
              id="sim-title"
              className="m-0 min-w-0 text-base font-bold wrap-break-word text-foreground sm:text-lg"
            >
              {copy.title}
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={enabled ? "fresh" : "neutral"}>{copy.badge}</Badge>
            <Button
              type="button"
              variant="secondary"
              size="wrap"
              className="max-w-full shrink"
              aria-expanded={enabled}
              onClick={toggleFlag}
            >
              {copy.toggle}
            </Button>
          </div>
        </div>
        <p className="m-0 text-sm leading-relaxed text-muted-foreground">
          {copy.description}
        </p>
        {enabled && (
          <SimulatorScenarioBar fridgeId={fridgeId} sender={sender} th={th} />
        )}
      </Card>

      {enabled && (
        <div
          className={cn(
            "grid min-w-0 grid-cols-1 gap-5 lg:items-start",
            room && "lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]",
          )}
        >
          {room && (
            <SimulatorLivePreview
              fridgeId={fridgeId}
              fridgeName={fridgeName ?? fridgeId}
              room={room}
              sender={sender}
              language={language}
            />
          )}

          <Card size="sm" className="min-w-0">
            <Tabs defaultValue="telemetry" className="min-w-0">
              <TabsList className="flex w-full flex-wrap">
                <TabsTrigger value="telemetry" className="min-w-fit flex-1">
                  {th ? "เซนเซอร์" : "Telemetry"}
                </TabsTrigger>
                <TabsTrigger value="door" className="min-w-fit flex-1">
                  {th ? "ประตู" : "Door"}
                </TabsTrigger>
                <TabsTrigger value="status" className="min-w-fit flex-1">
                  {th ? "อุปกรณ์" : "Devices"}
                </TabsTrigger>
                <TabsTrigger value="inventory" className="min-w-fit flex-1">
                  {th ? "อาหาร" : "Food"}
                </TabsTrigger>
                <TabsTrigger value="raw" className="min-w-fit flex-1">
                  Raw JSON
                </TabsTrigger>
              </TabsList>

              <TabsContent value="telemetry" className="mt-3">
                <TelemetrySimulatorSection sender={sender} th={th} />
              </TabsContent>
              <TabsContent value="door" className="mt-3">
                <DoorSimulatorSection sender={sender} th={th} />
              </TabsContent>
              <TabsContent value="status" className="mt-3">
                <StatusSimulatorSection sender={sender} th={th} />
              </TabsContent>
              <TabsContent value="inventory" className="mt-3">
                <InventorySimulatorSection
                  fridgeId={fridgeId}
                  items={room?.inventory}
                  sender={sender}
                  th={th}
                  language={language}
                />
              </TabsContent>
              <TabsContent value="raw" className="mt-3">
                <RawJsonSimulatorSection
                  fridgeId={fridgeId}
                  sender={sender}
                  th={th}
                />
              </TabsContent>
            </Tabs>

            {sender.lastResult && (
              <output
                className={cn(
                  "block max-w-full rounded-xl border p-3.5",
                  sender.lastResult.ok
                    ? "border-fresh-border bg-fresh-surface text-fresh-ink"
                    : "border-bad-border bg-bad-surface text-bad-ink",
                )}
              >
                <pre className="m-0 max-h-48 overflow-auto font-mono text-xs break-words whitespace-pre-wrap">
                  {sender.lastResult.text}
                </pre>
              </output>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}

export function GatewaySimulatorPage({
  fridgeId,
  fridgeName,
  room,
  language,
}: {
  fridgeId: string;
  fridgeName?: string;
  room: FridgeRoomState;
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
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
        <output className="sr-only">{t.loading}</output>
        <Skeleton className="h-32 w-full" />
      </div>
    );
  if (isAccessError(state.error) || !state.data)
    return <StatusAlert>{t.failed}</StatusAlert>;
  return (
    <GatewaySimulator
      fridgeId={fridgeId}
      fridgeName={fridgeName}
      gatewayToken={state.data.gatewayToken}
      room={room}
      language={language}
      defaultOpen
    />
  );
}
