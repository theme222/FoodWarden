import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { parseOptionalNumber, resolveTimestampS } from "./simulator-helpers";
import type { SimulatorSender } from "./useSimulatorSender";

export function TelemetrySimulatorSection({
  sender,
  th,
}: {
  sender: SimulatorSender;
  th: boolean;
}) {
  const formId = useId();
  const [nodeId, setNodeId] = useState("F0");
  const [temp, setTemp] = useState("4.2");
  const [voc, setVoc] = useState("95");
  const [light, setLight] = useState("20");
  const [timestampRaw, setTimestampRaw] = useState("");
  const [bypassCooldown, setBypassCooldown] = useState(false);

  function applyPreset(tVal: string, vVal: string, lVal: string) {
    setTemp(tVal);
    setVoc(vVal);
    setLight(lVal);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nowS = Math.floor(Date.now() / 1000);
    const trimmedNode = nodeId.trim();
    const parsedTemp = parseOptionalNumber(temp);
    const parsedVoc = parseOptionalNumber(voc);
    const parsedLight = parseOptionalNumber(light);
    const ts = resolveTimestampS(timestampRaw, nowS);
    if (
      !trimmedNode ||
      parsedTemp === "invalid" ||
      parsedVoc === "invalid" ||
      parsedLight === "invalid" ||
      ts === null
    ) {
      sender.reportInvalid(
        th ? "ค่าเซนเซอร์ไม่ถูกต้อง" : "Invalid telemetry values.",
      );
      return;
    }
    const endpoint = `/api/telemetry${bypassCooldown ? "?bypass_cooldown=1" : ""}`;
    await sender.send(endpoint, {
      samples: [
        {
          node_id: trimmedNode,
          timestamp_s: ts,
          temp_celsius: parsedTemp,
          voc_index: parsedVoc,
          light_ldr: parsedLight,
        },
      ],
    });
  }

  const bypassId = `${formId}-bypass`;
  const bypassLabel = th
    ? "ข้าม Cooldown แจ้งเตือน LINE (เฉพาะ dev + สิทธิ์ owner)"
    : "Bypass LINE alert cooldown (dev only, owner session)";

  return (
    <section
      className="flex min-w-0 flex-col gap-3 rounded-xl border border-border/80 bg-muted/35 p-4"
      aria-labelledby="sim-telemetry-title"
    >
      <h3
        id="sim-telemetry-title"
        className="m-0 text-sm font-bold text-foreground"
      >
        {th
          ? "1. ค่าเซนเซอร์ (Telemetry: กราฟ + แจ้งเตือนร้อน/VOC)"
          : "1. Sensor Telemetry (Charts + Heat/VOC Alerts)"}
      </h3>
      <div className="flex min-w-0 flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-auto min-h-11 max-w-full shrink py-2 text-left whitespace-normal sm:min-h-9"
          onClick={() => applyPreset("4.0", "80", "20")}
          disabled={sender.busy}
        >
          {th
            ? "ปกติ (4.0°C · VOC 80 · LDR 20)"
            : "Normal (4.0°C · VOC 80 · LDR 20)"}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-auto min-h-11 max-w-full shrink py-2 text-left whitespace-normal sm:min-h-9"
          onClick={() => applyPreset("10.5", "95", "20")}
          disabled={sender.busy}
        >
          {th
            ? "🔥 ตู้เย็นร้อน (10.5°C · แจ้งเตือน LINE)"
            : "🔥 Warm Fridge (10.5°C · LINE Alert)"}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-auto min-h-11 max-w-full shrink py-2 text-left whitespace-normal sm:min-h-9"
          onClick={() => applyPreset("4.5", "320", "20")}
          disabled={sender.busy}
        >
          {th
            ? "🧪 VOC สูง/อาหารเสีย (VOC 320 · แจ้งเตือน LINE)"
            : "🧪 High VOC / Spoilage (VOC 320 · LINE Alert)"}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-auto min-h-11 max-w-full shrink py-2 text-left whitespace-normal sm:min-h-9"
          onClick={() => applyPreset("11.2", "350", "85")}
          disabled={sender.busy}
        >
          {th
            ? "🔥+🧪 ร้อน + VOC สูง (11.2°C · VOC 350)"
            : "🔥+🧪 Warm + High VOC (11.2°C · VOC 350)"}
        </Button>
      </div>
      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => void submit(event)}
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${formId}-node`}>node_id</Label>
            <Input
              id={`${formId}-node`}
              value={nodeId}
              onChange={(e) => setNodeId(e.target.value)}
              required
              maxLength={128}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${formId}-temp`}>
              temp_celsius ({th ? "เว้นว่าง = null" : "blank = null"})
            </Label>
            <Input
              id={`${formId}-temp`}
              type="number"
              step="any"
              value={temp}
              onChange={(e) => setTemp(e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${formId}-voc`}>
              voc_index ({th ? "≥250 แจ้งเตือน" : "≥250 alerts"})
            </Label>
            <Input
              id={`${formId}-voc`}
              type="number"
              step="any"
              value={voc}
              onChange={(e) => setVoc(e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${formId}-light`}>light_ldr</Label>
            <Input
              id={`${formId}-light`}
              type="number"
              step="any"
              value={light}
              onChange={(e) => setLight(e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-2 lg:col-span-1">
            <Label htmlFor={`${formId}-ts`}>
              timestamp_s ({th ? "เว้นว่าง = ตอนนี้" : "blank = now"})
            </Label>
            <Input
              id={`${formId}-ts`}
              type="number"
              step="1"
              value={timestampRaw}
              onChange={(e) => setTimestampRaw(e.target.value)}
              placeholder={th ? "ค่าว่าง = เวลาปัจจุบัน" : "Blank = now"}
            />
          </div>
        </div>
        <label
          htmlFor={bypassId}
          className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm text-foreground"
        >
          <Checkbox
            id={bypassId}
            aria-label={bypassLabel}
            checked={bypassCooldown}
            onCheckedChange={(next) => setBypassCooldown(Boolean(next))}
          />
          <span className="leading-snug">{bypassLabel}</span>
        </label>
        <div>
          <Button type="submit" variant="primary" disabled={sender.busy}>
            {th ? "ส่งค่า Telemetry" : "Send Telemetry"}
          </Button>
        </div>
      </form>
    </section>
  );
}
