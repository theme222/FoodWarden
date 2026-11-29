import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  RAW_ENDPOINTS,
  sampleRawPayload,
  sampleSustainedTelemetryJson,
  type RawEndpoint,
} from "./simulator-helpers";
import type { SimulatorSender } from "./useSimulatorSender";

export function RawJsonSimulatorSection({
  fridgeId,
  sender,
  th,
}: {
  fridgeId: string;
  sender: SimulatorSender;
  th: boolean;
}) {
  const formId = useId();
  const [endpoint, setEndpoint] = useState<RawEndpoint>(RAW_ENDPOINTS[0]);
  const [rawJson, setRawJson] = useState(() =>
    sampleRawPayload(RAW_ENDPOINTS[0], fridgeId),
  );
  const [bypassCooldown, setBypassCooldown] = useState(false);

  const supportsBypass =
    endpoint === "/api/telemetry" || endpoint === "/api/door_events";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      JSON.parse(rawJson);
    } catch {
      sender.reportInvalid(th ? "รูปแบบ JSON ไม่ถูกต้อง" : "Invalid JSON syntax.");
      return;
    }
    const headers = endpoint.startsWith("/api/inventory/checkin")
      ? { "Idempotency-Key": crypto.randomUUID() }
      : undefined;
    const target =
      supportsBypass && bypassCooldown
        ? `${endpoint}?bypass_cooldown=1`
        : endpoint;
    await sender.send(target, rawJson, headers);
  }

  const bypassId = `${formId}-bypass`;
  const bypassLabel = th
    ? "แนบ ?bypass_cooldown=1 (เฉพาะ dev + สิทธิ์ owner)"
    : "Append ?bypass_cooldown=1 (dev only, owner session)";

  return (
    <section
      className="flex min-w-0 flex-col gap-3"
      aria-labelledby="sim-raw-title"
    >
      <h3 id="sim-raw-title" className="m-0 text-sm font-bold text-foreground">
        {th ? "ส่ง Raw JSON กำหนดเอง" : "Custom Raw Gateway JSON"}
      </h3>
      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => void submit(event)}
      >
        <div className="flex flex-col gap-1.5 sm:max-w-xs">
          <Label htmlFor={`${formId}-endpoint`}>Endpoint</Label>
          <Select
            value={endpoint}
            onValueChange={(next) => {
              const matched = RAW_ENDPOINTS.find((item) => item === next);
              if (matched) setEndpoint(matched);
            }}
          >
            <SelectTrigger
              id={`${formId}-endpoint`}
              className="w-full justify-between font-mono text-xs"
            >
              <SelectValue>{endpoint}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {RAW_ENDPOINTS.map((candidate) => (
                <SelectItem
                  key={candidate}
                  value={candidate}
                  className="font-mono text-xs"
                >
                  {candidate}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${formId}-json`}>JSON Body</Label>
          <textarea
            id={`${formId}-json`}
            rows={9}
            className="min-h-44 w-full rounded-lg border border-border bg-card p-3 font-mono text-xs text-foreground shadow-xs outline-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring"
            value={rawJson}
            onChange={(e) => setRawJson(e.target.value)}
            spellCheck={false}
          />
        </div>
        {supportsBypass && (
          <label
            htmlFor={bypassId}
            className="flex min-h-10 cursor-pointer items-center gap-2.5 text-sm text-foreground"
          >
            <Checkbox
              id={bypassId}
              aria-label={bypassLabel}
              checked={bypassCooldown}
              onCheckedChange={(next) => setBypassCooldown(Boolean(next))}
            />
            <span className="leading-snug">{bypassLabel}</span>
          </label>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={sender.busy}
            onClick={() => setRawJson(sampleRawPayload(endpoint, fridgeId))}
          >
            {th ? "โหลดตัวอย่าง JSON" : "Load sample JSON"}
          </Button>
          {endpoint === "/api/telemetry" && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={sender.busy}
              onClick={() => setRawJson(sampleSustainedTelemetryJson())}
            >
              {th
                ? "โหลดตัวอย่างเตือน LINE 15 นาที (4 จุด)"
                : "Load 15m LINE alert batch"}
            </Button>
          )}
          <Button type="submit" variant="primary" disabled={sender.busy}>
            {th ? "ส่ง Raw JSON" : "Send Raw JSON"}
          </Button>
        </div>
      </form>
    </section>
  );
}
