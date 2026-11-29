import { useId, useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NodeStatusCard } from "./NodeStatusCard";
import {
  parseOptionalNumber,
  resolveNodeLastSeen,
  type NodeStatusMode,
} from "./simulator-helpers";
import type { SimulatorSender } from "./useSimulatorSender";

export function StatusSimulatorSection({
  sender,
  th,
}: {
  sender: SimulatorSender;
  th: boolean;
}) {
  const formId = useId();
  const [c0Offset, setC0Offset] = useState("0");
  const [f0Id, setF0Id] = useState("F0");
  const [f0Mode, setF0Mode] = useState<NodeStatusMode>("now");
  const [f0Offset, setF0Offset] = useState("-60");
  const [d0Id, setD0Id] = useState("D0");
  const [d0Mode, setD0Mode] = useState<NodeStatusMode>("now");
  const [d0Offset, setD0Offset] = useState("-60");
  const [extraId, setExtraId] = useState("");
  const [extraOffset, setExtraOffset] = useState("0");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nowS = Math.floor(Date.now() / 1000);
    const parsedC0Offset = parseOptionalNumber(c0Offset);
    const f0Last = resolveNodeLastSeen(f0Mode, f0Offset, nowS);
    const d0Last = resolveNodeLastSeen(d0Mode, d0Offset, nowS);
    if (
      parsedC0Offset === null ||
      parsedC0Offset === "invalid" ||
      !f0Id.trim() ||
      f0Last === "invalid" ||
      !d0Id.trim() ||
      d0Last === "invalid"
    ) {
      sender.reportInvalid(
        th ? "ค่าสถานะโหนดไม่ถูกต้อง" : "Invalid node status values.",
      );
      return;
    }
    const nodes: Array<{ node_id: string; last_seen_s: number | null }> = [
      {
        node_id: "C0",
        last_seen_s: Math.max(0, Math.round(nowS + parsedC0Offset)),
      },
      { node_id: f0Id.trim(), last_seen_s: f0Last },
      { node_id: d0Id.trim(), last_seen_s: d0Last },
    ];
    if (extraId.trim()) {
      const parsedExtra = parseOptionalNumber(extraOffset);
      if (parsedExtra === "invalid") {
        sender.reportInvalid(
          th ? "ค่า offset โหนดเสริมไม่ถูกต้อง" : "Invalid extra node offset.",
        );
        return;
      }
      nodes.push({
        node_id: extraId.trim(),
        last_seen_s:
          parsedExtra === null
            ? null
            : Math.max(0, Math.round(nowS + parsedExtra)),
      });
    }
    await sender.send("/api/status", { nodes });
  }

  return (
    <section
      className="flex min-w-0 flex-col gap-3"
      aria-labelledby="sim-status-title"
    >
      <h3
        id="sim-status-title"
        className="m-0 text-sm font-bold text-foreground"
      >
        {th
          ? "จำลองสถานะออนไลน์อุปกรณ์ (Heartbeat)"
          : "Node Online Heartbeat Status"}
      </h3>
      <div className="flex flex-wrap gap-1.5">
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => {
            setC0Offset("0");
            setF0Mode("now");
            setD0Mode("now");
          }}
        >
          {th ? "ออนไลน์ครบทุกตัว" : "All online"}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => {
            setC0Offset("0");
            setF0Mode("2h_ago");
            setD0Mode("now");
          }}
        >
          {th ? "เซนเซอร์ F0 หลุด" : "F0 offline"}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => {
            setC0Offset("0");
            setF0Mode("now");
            setD0Mode("2h_ago");
          }}
        >
          {th ? "ประตู D0 หลุด" : "D0 offline"}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => {
            setC0Offset("-300");
            setF0Mode("now");
            setD0Mode("now");
          }}
        >
          {th ? "เกตเวย์ C0 หลุด" : "Gateway C0 offline"}
        </Button>
      </div>

      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => void submit(event)}
      >
        <div className="flex flex-col gap-2 rounded-xl border border-border/80 bg-card p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Label htmlFor={`${formId}-c0`} className="font-bold">
              Gateway C0 (Pi-top [4])
            </Label>
            <Badge variant={Number(c0Offset) < -180 ? "destructive" : "fresh"}>
              {Number(c0Offset) < -180
                ? th
                  ? "ขาดการติดต่อ (>3 นาที)"
                  : "Stale (>3m)"
                : th
                  ? "ออนไลน์"
                  : "Online"}
            </Badge>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { val: "0", label: th ? "ตอนนี้ (0s)" : "Now (0s)" },
              {
                val: "-300",
                label: th ? "ขาดติดต่อ (-5 นาที)" : "Stale (-5m)",
              },
            ].map((item) => (
              <Button
                key={item.val}
                type="button"
                size="sm"
                variant={c0Offset === item.val ? "primary" : "outline"}
                onClick={() => setC0Offset(item.val)}
              >
                {item.label}
              </Button>
            ))}
            <Input
              id={`${formId}-c0`}
              type="number"
              step="1"
              value={c0Offset}
              onChange={(e) => setC0Offset(e.target.value)}
              className="w-28 tabular-nums"
            />
          </div>
        </div>

        <NodeStatusCard
          idPrefix={`${formId}-f0`}
          title={th ? "เซนเซอร์ตู้เย็น" : "Fridge Sensor"}
          id={f0Id}
          mode={f0Mode}
          offset={f0Offset}
          midMode="5m_ago"
          midLabel={th ? "หลับ 5 นาที (-300s)" : "5m (-300s)"}
          th={th}
          onIdChange={setF0Id}
          onModeChange={setF0Mode}
          onOffsetChange={setF0Offset}
        />
        <NodeStatusCard
          idPrefix={`${formId}-d0`}
          title={th ? "ตัวปิดประตู" : "Door Closer"}
          id={d0Id}
          mode={d0Mode}
          offset={d0Offset}
          midMode="10m_ago"
          midLabel={th ? "ช้า 10 นาที (-600s)" : "10m (-600s)"}
          th={th}
          onIdChange={setD0Id}
          onModeChange={setD0Mode}
          onOffsetChange={setD0Offset}
        />

        <details className="rounded-xl border border-border/80 bg-muted/30 p-3">
          <summary className="cursor-pointer text-xs font-semibold text-muted-foreground">
            {th ? "เพิ่มโหนดเสริม (ไม่บังคับ)" : "Optional extra node"}
          </summary>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${formId}-extra-id`}>node_id</Label>
              <Input
                id={`${formId}-extra-id`}
                value={extraId}
                onChange={(e) => setExtraId(e.target.value)}
                placeholder="e.g. F1"
                maxLength={128}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${formId}-extra-offset`}>offset (sec)</Label>
              <Input
                id={`${formId}-extra-offset`}
                type="number"
                step="1"
                value={extraOffset}
                onChange={(e) => setExtraOffset(e.target.value)}
              />
            </div>
          </div>
        </details>

        <div>
          <Button type="submit" variant="primary" disabled={sender.busy}>
            {th ? "ส่งสถานะอุปกรณ์ (Status)" : "Send Device Status"}
          </Button>
        </div>
      </form>
    </section>
  );
}
