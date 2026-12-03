import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LIGHT_OPEN_LDR } from "@/features/monitoring/kpi-selectors";
import {
  buildHourlyTelemetryCurve,
  buildSustainedTelemetryBatch,
  parseOptionalNumber,
  resolveTimestampS,
} from "./simulator-helpers";
import { telemetryPresets } from "./simulator-presets";
import { TelemetryMetricControl } from "./TelemetryMetricControl";
import type { SimulatorSender } from "./useSimulatorSender";

type SendMode = "single" | "sustained" | "curve";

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
  const [sendMode, setSendMode] = useState<SendMode>("single");
  const [timestampRaw, setTimestampRaw] = useState("");
  const [bypassCooldown, setBypassCooldown] = useState(false);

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
    const samples =
      sendMode === "sustained"
        ? buildSustainedTelemetryBatch(
            trimmedNode,
            parsedTemp,
            parsedVoc,
            parsedLight,
            ts,
          )
        : sendMode === "curve"
          ? buildHourlyTelemetryCurve(
              trimmedNode,
              parsedTemp,
              parsedVoc,
              parsedLight,
              ts,
            )
          : [
              {
                node_id: trimmedNode,
                timestamp_s: ts,
                temp_celsius: parsedTemp,
                voc_index: parsedVoc,
                light_ldr: parsedLight,
              },
            ];
    const endpoint = `/api/telemetry${bypassCooldown ? "?bypass_cooldown=1" : ""}`;
    await sender.send(endpoint, { samples });
  }

  const presets = telemetryPresets(th);
  const parsedT = parseOptionalNumber(temp);
  const parsedV = parseOptionalNumber(voc);
  const parsedL = parseOptionalNumber(light);
  const bypassId = `${formId}-bypass`;
  const bypassLabel = th
    ? "ข้าม Cooldown แจ้งเตือน LINE (เฉพาะ dev + สิทธิ์ owner)"
    : "Bypass LINE alert cooldown (dev only, owner session)";
  const modeOptions: Array<{ value: SendMode; th: string; en: string }> = [
    { value: "single", th: "ส่ง 1 ค่าตอนนี้", en: "Single now" },
    {
      value: "sustained",
      th: "ต่อเนื่อง 15 นาที (4 จุด · ยิง LINE)",
      en: "15m sustained (4 pts · triggers LINE)",
    },
    { value: "curve", th: "เติมกราฟ 1 ชม. (12 จุด)", en: "1h curve (12 pts)" },
  ];

  return (
    <section
      className="flex min-w-0 flex-col gap-3"
      aria-labelledby="sim-telemetry-title"
    >
      <h3
        id="sim-telemetry-title"
        className="m-0 text-sm font-bold text-foreground"
      >
        {th
          ? "จำลองค่าเซนเซอร์ (อุณหภูมิ · คุณภาพอากาศ · แสง)"
          : "Sensor Telemetry (Temperature · VOC · Light)"}
      </h3>
      <div className="flex flex-wrap gap-1.5">
        {presets.map((preset) => (
          <Button
            key={preset.label}
            type="button"
            variant="outline"
            size="sm"
            disabled={sender.busy}
            onClick={() => {
              setTemp(preset.t);
              setVoc(preset.v);
              setLight(preset.l);
            }}
          >
            {preset.label}
          </Button>
        ))}
      </div>

      <form
        noValidate
        className="flex flex-col gap-3"
        onSubmit={(event) => void submit(event)}
      >
        <TelemetryMetricControl
          id={`${formId}-temp`}
          label={th ? "อุณหภูมิ" : "Temperature"}
          unit="°C"
          value={temp}
          min={-5}
          max={25}
          step={0.5}
          sliderFallback={4.2}
          alert={typeof parsedT === "number" && parsedT > 8}
          alertLabel={th ? "เกิน 8°C (เตือนร้อน)" : "> 8°C (Warm alert)"}
          okLabel={th ? "เย็นปกติ" : "Normal"}
          th={th}
          onChange={setTemp}
        />
        <TelemetryMetricControl
          id={`${formId}-voc`}
          label={th ? "คุณภาพอากาศ" : "Air Quality"}
          unit="VOC"
          value={voc}
          min={0}
          max={500}
          step={5}
          sliderFallback={95}
          alert={typeof parsedV === "number" && parsedV >= 250}
          alertLabel={th ? "≥ 250 (เตือนเสีย)" : "≥ 250 (Spoil alert)"}
          okLabel={th ? "อากาศปกติ" : "Normal"}
          th={th}
          onChange={setVoc}
        />
        <TelemetryMetricControl
          id={`${formId}-light`}
          label={th ? "แสงในตู้เย็น" : "Light LDR"}
          unit="LDR"
          value={light}
          min={0}
          max={1600}
          step={10}
          sliderFallback={20}
          alert={typeof parsedL === "number" && parsedL > LIGHT_OPEN_LDR}
          alertLabel={
            th
              ? `> ${LIGHT_OPEN_LDR} (ประตูเปิด)`
              : `> ${LIGHT_OPEN_LDR} (Door open)`
          }
          okLabel={th ? "ภายในมืด" : "Dark inside"}
          th={th}
          onChange={setLight}
        />

        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold text-muted-foreground">
            {th ? "รูปแบบการส่งข้อมูล" : "Batch send mode"}
          </span>
          <div className="flex flex-wrap gap-1.5">
            {modeOptions.map((option) => (
              <Button
                key={option.value}
                type="button"
                size="sm"
                variant={sendMode === option.value ? "primary" : "outline"}
                aria-pressed={sendMode === option.value}
                onClick={() => setSendMode(option.value)}
              >
                {th ? option.th : option.en}
              </Button>
            ))}
          </div>
        </div>

        <details className="rounded-xl border border-border/80 bg-muted/30 p-3">
          <summary className="cursor-pointer text-xs font-semibold text-muted-foreground">
            {th
              ? "ตั้งค่าขั้นสูง (node_id, timestamp, bypass cooldown)"
              : "Advanced options (node_id, timestamp, bypass cooldown)"}
          </summary>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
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
            className="mt-3 flex min-h-10 cursor-pointer items-center gap-2.5 text-sm text-foreground"
          >
            <Checkbox
              id={bypassId}
              aria-label={bypassLabel}
              checked={bypassCooldown}
              onCheckedChange={(next) => setBypassCooldown(Boolean(next))}
            />
            <span className="leading-snug">{bypassLabel}</span>
          </label>
        </details>

        <div>
          <Button type="submit" variant="primary" disabled={sender.busy}>
            {th ? "ส่งค่า Telemetry" : "Send Telemetry"}
          </Button>
        </div>
      </form>
    </section>
  );
}
