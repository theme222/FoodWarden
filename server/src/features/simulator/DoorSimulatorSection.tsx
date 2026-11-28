import { useState } from "react";
import type { FormEvent } from "react";
import { DOOR_STATUSES, resolveTimestampS } from "./simulator-helpers";
import type { SimulatorSender } from "./useSimulatorSender";

export function DoorSimulatorSection({
  sender,
  th,
}: {
  sender: SimulatorSender;
  th: boolean;
}) {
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

  return (
    <section className="sim-panel" aria-labelledby="sim-door-title">
      <h3 id="sim-door-title">
        {th ? "2. เหตุการณ์ประตู (Door Events)" : "2. Door Events"}
      </h3>
      <form onSubmit={(event) => void submit(event)}>
        <div className="sim-grid">
          <label>
            node_id
            <input
              value={nodeId}
              onChange={(e) => setNodeId(e.target.value)}
              required
              maxLength={128}
            />
          </label>
          <label>
            status
            <select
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
          </label>
          <label>
            timestamp_s ({th ? "เว้นว่าง = ตอนนี้" : "blank = now"})
            <input
              type="number"
              step="1"
              value={timestampRaw}
              onChange={(e) => setTimestampRaw(e.target.value)}
              placeholder={th ? "ค่าว่าง = เวลาปัจจุบัน" : "Blank = now"}
            />
          </label>
        </div>
        <label className="toggle-row">
          <span>
            {th
              ? "ข้าม Cooldown แจ้งเตือน LINE (เฉพาะ dev + สิทธิ์ owner)"
              : "Bypass LINE alert cooldown (dev only, owner session)"}
          </span>
          <input
            type="checkbox"
            checked={bypassCooldown}
            onChange={(e) => setBypassCooldown(e.target.checked)}
          />
        </label>
        <div className="form-actions">
          <button type="submit" className="primary" disabled={sender.busy}>
            {th ? "ส่งเหตุการณ์ประตู" : "Send Door Event"}
          </button>
        </div>
      </form>
    </section>
  );
}
