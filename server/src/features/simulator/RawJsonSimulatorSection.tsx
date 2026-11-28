import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  RAW_ENDPOINTS,
  sampleRawPayload,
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
    await sender.send(endpoint, rawJson, headers);
  }

  return (
    <section
      className="flex min-w-0 flex-col gap-3 rounded-xl border border-border/80 bg-muted/35 p-4"
      aria-labelledby="sim-raw-title"
    >
      <h3 id="sim-raw-title" className="m-0 text-sm font-bold text-foreground">
        {th
          ? "5. ส่ง Raw JSON กำหนดเอง (Custom Raw Gateway Request)"
          : "5. Custom Raw Gateway JSON"}
      </h3>
      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => void submit(event)}
      >
        <div className="flex flex-col gap-1.5 sm:max-w-xs">
          <Label htmlFor={`${formId}-endpoint`}>Endpoint</Label>
          <select
            id={`${formId}-endpoint`}
            className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm font-normal text-foreground shadow-xs outline-none focus-visible:outline-2 focus-visible:outline-ring max-md:h-11"
            value={endpoint}
            onChange={(e) => setEndpoint(e.target.value as RawEndpoint)}
          >
            {RAW_ENDPOINTS.map((candidate) => (
              <option key={candidate} value={candidate}>
                {candidate}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${formId}-json`}>JSON Body</Label>
          <textarea
            id={`${formId}-json`}
            rows={7}
            className="min-h-36 w-full rounded-lg border border-border bg-card p-3 font-mono text-xs text-foreground shadow-xs outline-none focus-visible:outline-2 focus-visible:outline-ring"
            value={rawJson}
            onChange={(e) => setRawJson(e.target.value)}
            spellCheck={false}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={sender.busy}
            onClick={() => setRawJson(sampleRawPayload(endpoint, fridgeId))}
          >
            {th ? "โหลดตัวอย่าง JSON" : "Load sample JSON"}
          </Button>
          <Button type="submit" variant="primary" disabled={sender.busy}>
            {th ? "ส่ง Raw JSON" : "Send Raw JSON"}
          </Button>
        </div>
      </form>
    </section>
  );
}
