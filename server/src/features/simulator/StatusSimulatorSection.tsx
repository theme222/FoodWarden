import { useState } from "react";
import type { FormEvent } from "react";
import { parseOptionalNumber, resolveNodeLastSeen } from "./simulator-helpers";
import type { NodeStatusMode } from "./simulator-helpers";
import type { SimulatorSender } from "./useSimulatorSender";

function NodeHeartbeatFields({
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
      <label>
        {idLabel}
        <input
          value={id}
          onChange={(e) => onIdChange(e.target.value)}
          required
          maxLength={128}
        />
      </label>
      <label>
        {modeLabel}
        <select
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
      </label>
      {mode === "custom" && (
        <label>
          {id || fallbackId} offset (sec)
          <input
            type="number"
            step="1"
            value={offset}
            onChange={(e) => onOffsetChange(e.target.value)}
          />
        </label>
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
    <section className="sim-panel" aria-labelledby="sim-status-title">
      <h3 id="sim-status-title">
        {th
          ? "3. สถานะออนไลน์อุปกรณ์ (Node Heartbeat Status)"
          : "3. Node Online Heartbeat Status"}
      </h3>
      <form onSubmit={(event) => void submit(event)}>
        <div className="sim-grid">
          <label>
            Gateway C0 offset (sec)
            <input
              type="number"
              step="1"
              value={c0Offset}
              onChange={(e) => setC0Offset(e.target.value)}
            />
          </label>
          <NodeHeartbeatFields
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
          <label>
            {th ? "โหนดเสริม (ไม่บังคับ)" : "Extra node ID (optional)"}
            <input
              value={extraId}
              onChange={(e) => setExtraId(e.target.value)}
              placeholder="e.g. F1"
              maxLength={128}
            />
          </label>
          {extraId.trim() && (
            <label>
              {extraId.trim()} offset (sec)
              <input
                type="number"
                step="1"
                value={extraOffset}
                onChange={(e) => setExtraOffset(e.target.value)}
              />
            </label>
          )}
        </div>
        <div className="form-actions">
          <button type="submit" className="primary" disabled={sender.busy}>
            {th ? "ส่งสถานะอุปกรณ์ (Status)" : "Send Device Status"}
          </button>
        </div>
      </form>
    </section>
  );
}
