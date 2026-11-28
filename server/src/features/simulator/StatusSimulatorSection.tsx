import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  parseOptionalNumber,
  resolveNodeLastSeen,
  type NodeStatusMode,
} from "./simulator-helpers";
import type { SimulatorSender } from "./useSimulatorSender";

function NodeHeartbeatFields({
  idPrefix,
  idLabel,
  modeLabel,
  fallbackId,
  midMode,
  midLabel,
  id,
  mode,
  offset,
  th,
  onIdChange,
  onModeChange,
  onOffsetChange,
}: {
  idPrefix: string;
  idLabel: string;
  modeLabel: string;
  fallbackId: string;
  midMode: "5m_ago" | "10m_ago";
  midLabel: string;
  id: string;
  mode: NodeStatusMode;
  offset: string;
  th: boolean;
  onIdChange: (value: string) => void;
  onModeChange: (value: NodeStatusMode) => void;
  onOffsetChange: (value: string) => void;
}) {
  return (
    <>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${idPrefix}-id`}>{idLabel}</Label>
        <Input
          id={`${idPrefix}-id`}
          value={id}
          onChange={(e) => onIdChange(e.target.value)}
          required
          maxLength={128}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${idPrefix}-mode`}>{modeLabel}</Label>
        <select
          id={`${idPrefix}-mode`}
          className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm font-normal text-foreground shadow-xs outline-none focus-visible:outline-2 focus-visible:outline-ring max-md:h-11"
          value={mode}
          onChange={(e) => onModeChange(e.target.value as NodeStatusMode)}
        >
          <option value="now">{th ? "ตอนนี้ (now)" : "Now"}</option>
          <option value={midMode}>{midLabel}</option>
          <option value="2h_ago">
            {th ? "2 ชม.ก่อน / stale (-7200s)" : "2h ago / stale (-7200s)"}
          </option>
          <option value="null">null ({th ? "ไม่พบ" : "unreported"})</option>
          <option value="custom">
            {th ? "กำหนด offset (วินาที)" : "Custom offset (sec)"}
          </option>
        </select>
      </div>
      {mode === "custom" && (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${idPrefix}-offset`}>
            {id || fallbackId} offset (sec)
          </Label>
          <Input
            id={`${idPrefix}-offset`}
            type="number"
            step="1"
            value={offset}
            onChange={(e) => onOffsetChange(e.target.value)}
          />
        </div>
      )}
    </>
  );
}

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
    const invalidMain =
      parsedC0Offset === null ||
      parsedC0Offset === "invalid" ||
      !f0Id.trim() ||
      f0Last === "invalid" ||
      !d0Id.trim() ||
      d0Last === "invalid";
    if (invalidMain) {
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
      className="flex min-w-0 flex-col gap-3 rounded-xl border border-border/80 bg-muted/35 p-4"
      aria-labelledby="sim-status-title"
    >
      <h3
        id="sim-status-title"
        className="m-0 text-sm font-bold text-foreground"
      >
        {th
          ? "3. สถานะออนไลน์อุปกรณ์ (Node Heartbeat Status)"
          : "3. Node Online Heartbeat Status"}
      </h3>
      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => void submit(event)}
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${formId}-c0`}>Gateway C0 offset (sec)</Label>
            <Input
              id={`${formId}-c0`}
              type="number"
              step="1"
              value={c0Offset}
              onChange={(e) => setC0Offset(e.target.value)}
            />
          </div>
          <NodeHeartbeatFields
            idPrefix={`${formId}-f0`}
            idLabel={th ? "รหัสโหนดเซนเซอร์ตู้เย็น" : "Sensor node ID"}
            modeLabel={th ? "สถานะโหนดเซนเซอร์" : "Sensor last seen"}
            fallbackId="F0"
            midMode="5m_ago"
            midLabel={th ? "5 นาทีก่อน (-300s)" : "5m ago (-300s)"}
            id={f0Id}
            mode={f0Mode}
            offset={f0Offset}
            th={th}
            onIdChange={setF0Id}
            onModeChange={setF0Mode}
            onOffsetChange={setF0Offset}
          />
          <NodeHeartbeatFields
            idPrefix={`${formId}-d0`}
            idLabel={th ? "รหัสโหนดประตูปิดเอง" : "Door closer node ID"}
            modeLabel={th ? "สถานะโหนดประตู" : "Door closer last seen"}
            fallbackId="D0"
            midMode="10m_ago"
            midLabel={th ? "10 นาทีก่อน (-600s)" : "10m ago (-600s)"}
            id={d0Id}
            mode={d0Mode}
            offset={d0Offset}
            th={th}
            onIdChange={setD0Id}
            onModeChange={setD0Mode}
            onOffsetChange={setD0Offset}
          />
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${formId}-extra-id`}>
              {th ? "โหนดเสริม (ไม่บังคับ)" : "Extra node ID (optional)"}
            </Label>
            <Input
              id={`${formId}-extra-id`}
              value={extraId}
              onChange={(e) => setExtraId(e.target.value)}
              placeholder="e.g. F1"
              maxLength={128}
            />
          </div>
          {extraId.trim() && (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${formId}-extra-offset`}>
                {extraId.trim()} offset (sec)
              </Label>
              <Input
                id={`${formId}-extra-offset`}
                type="number"
                step="1"
                value={extraOffset}
                onChange={(e) => setExtraOffset(e.target.value)}
              />
            </div>
          )}
        </div>
        <div>
          <Button type="submit" variant="primary" disabled={sender.busy}>
            {th ? "ส่งสถานะอุปกรณ์ (Status)" : "Send Device Status"}
          </Button>
        </div>
      </form>
    </section>
  );
}
