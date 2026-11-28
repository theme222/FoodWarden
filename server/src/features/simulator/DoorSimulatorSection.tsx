import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DOOR_STATUSES, resolveTimestampS } from "./simulator-helpers";
import type { SimulatorSender } from "./useSimulatorSender";

export function DoorSimulatorSection({
  sender,
  th,
}: {
  sender: SimulatorSender;
  th: boolean;
}) {
  const formId = useId();
  const [nodeId, setNodeId] = useState("D0");
  const [status, setStatus] =
    useState<(typeof DOOR_STATUSES)[number]>("OBSTRUCTION_ERROR");
  const [timestampRaw, setTimestampRaw] = useState("");
  const [bypassCooldown, setBypassCooldown] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nowS = Math.floor(Date.now() / 1000);
    const trimmedNode = nodeId.trim();
    const ts = resolveTimestampS(timestampRaw, nowS);
    if (!trimmedNode || ts === null) {
      sender.reportInvalid(
        th ? "ข้อมูลเหตุการณ์ประตูไม่ถูกต้อง" : "Invalid door event values.",
      );
      return;
    }
    const endpoint = `/api/door_events${bypassCooldown ? "?bypass_cooldown=1" : ""}`;
    await sender.send(endpoint, {
      events: [{ node_id: trimmedNode, timestamp_s: ts, status }],
    });
  }

  const bypassId = `${formId}-bypass`;
  const bypassLabel = th
    ? "ข้าม Cooldown แจ้งเตือน LINE (เฉพาะ dev + สิทธิ์ owner)"
    : "Bypass LINE alert cooldown (dev only, owner session)";

  return (
    <section
      className="flex min-w-0 flex-col gap-3 rounded-xl border border-border/80 bg-muted/35 p-4"
      aria-labelledby="sim-door-title"
    >
      <h3 id="sim-door-title" className="m-0 text-sm font-bold text-foreground">
        {th ? "2. เหตุการณ์ประตู (Door Events)" : "2. Door Events"}
      </h3>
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
            <Label htmlFor={`${formId}-status`}>status</Label>
            <select
              id={`${formId}-status`}
              className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm font-normal text-foreground shadow-xs outline-none focus-visible:outline-2 focus-visible:outline-ring max-md:h-11"
              value={status}
              onChange={(e) =>
                setStatus(e.target.value as (typeof DOOR_STATUSES)[number])
              }
            >
              {DOOR_STATUSES.map((candidate) => (
                <option key={candidate} value={candidate}>
                  {candidate}
                </option>
              ))}
            </select>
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
            {th ? "ส่งเหตุการณ์ประตู" : "Send Door Event"}
          </Button>
        </div>
      </form>
    </section>
  );
}
