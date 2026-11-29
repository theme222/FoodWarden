import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { words } from "@/i18n/words";
import { cn } from "@/lib/utils";
import {
  DOOR_FAULT_STATUSES,
  DOOR_STATUSES,
  resolveTimestampS,
} from "./simulator-helpers";
import type { SimulatorSender } from "./useSimulatorSender";

export function DoorSimulatorSection({
  sender,
  th,
}: {
  sender: SimulatorSender;
  th: boolean;
}) {
  const formId = useId();
  const t = words[th ? "th" : "en"];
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
  const faultStatuses = DOOR_STATUSES.filter((item) =>
    DOOR_FAULT_STATUSES.has(item),
  );
  const normalStatuses = DOOR_STATUSES.filter(
    (item) => !DOOR_FAULT_STATUSES.has(item),
  );

  function renderTile(candidate: (typeof DOOR_STATUSES)[number]) {
    const selected = status === candidate;
    const isFault = DOOR_FAULT_STATUSES.has(candidate);
    const label = t[`door_${candidate}` as keyof typeof t] ?? candidate;
    return (
      <button
        key={candidate}
        type="button"
        aria-pressed={selected}
        onClick={() => setStatus(candidate)}
        className={cn(
          "flex min-h-14 cursor-pointer flex-col items-start justify-center gap-0.5 rounded-xl border p-2.5 text-left transition-colors focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring",
          selected
            ? isFault
              ? "border-destructive bg-bad-surface text-bad-ink ring-2 ring-destructive/35"
              : "border-primary bg-lime-soft text-foreground ring-2 ring-primary/30"
            : "border-border bg-card text-foreground hover:bg-secondary/60",
        )}
      >
        <span className="text-sm leading-tight font-semibold">{label}</span>
        <span className="font-mono text-xs opacity-75">{candidate}</span>
      </button>
    );
  }

  return (
    <section
      className="flex min-w-0 flex-col gap-3"
      aria-labelledby="sim-door-title"
    >
      <h3 id="sim-door-title" className="m-0 text-sm font-bold text-foreground">
        {th ? "จำลองเหตุการณ์ประตูปิดเอง" : "Door Closer Events"}
      </h3>
      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => void submit(event)}
      >
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold text-bad-ink">
            {th
              ? "เหตุขัดข้อง (ยิงแล้วแจ้งเตือน LINE ทันที)"
              : "Door faults (triggers immediate LINE alert)"}
          </span>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {faultStatuses.map(renderTile)}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold text-muted-foreground">
            {th ? "สถานะการทำงานปกติ" : "Normal operation"}
          </span>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {normalStatuses.map(renderTile)}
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
            {th ? "ส่งเหตุการณ์ประตู" : "Send Door Event"}
          </Button>
        </div>
      </form>
    </section>
  );
}
