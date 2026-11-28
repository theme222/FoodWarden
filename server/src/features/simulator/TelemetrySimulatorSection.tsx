import { useState } from "react";
import type { FormEvent } from "react";
import { parseOptionalNumber, resolveTimestampS } from "./simulator-helpers";
import type { SimulatorSender } from "./useSimulatorSender";

export function TelemetrySimulatorSection({
  sender,
  th,
}: {
  sender: SimulatorSender;
  th: boolean;
}) {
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

  return (
    <section className="sim-panel" aria-labelledby="sim-telemetry-title">
      <h3 id="sim-telemetry-title">
        {th
          ? "1. ค่าเซนเซอร์ (Telemetry: กราฟ + แจ้งเตือนร้อน/VOC)"
          : "1. Sensor Telemetry (Charts + Heat/VOC Alerts)"}
      </h3>
      <div className="category-chips">
        <button
          type="button"
          className="chip min-h-11 sm:min-h-[38px]"
          onClick={() => applyPreset("4.0", "80", "20")}
          disabled={sender.busy}
        >
          {th
            ? "ปกติ (4.0°C · VOC 80 · LDR 20)"
            : "Normal (4.0°C · VOC 80 · LDR 20)"}
        </button>
        <button
          type="button"
          className="chip min-h-11 sm:min-h-[38px]"
          onClick={() => applyPreset("10.5", "95", "20")}
          disabled={sender.busy}
        >
          {th
            ? "🔥 ตู้เย็นร้อน (10.5°C · แจ้งเตือน LINE)"
            : "🔥 Warm Fridge (10.5°C · LINE Alert)"}
        </button>
        <button
          type="button"
          className="chip min-h-11 sm:min-h-[38px]"
          onClick={() => applyPreset("4.5", "320", "20")}
          disabled={sender.busy}
        >
          {th
            ? "🧪 VOC สูง/อาหารเสีย (VOC 320 · แจ้งเตือน LINE)"
            : "🧪 High VOC / Spoilage (VOC 320 · LINE Alert)"}
        </button>
        <button
          type="button"
          className="chip min-h-11 sm:min-h-[38px]"
          onClick={() => applyPreset("11.2", "350", "85")}
          disabled={sender.busy}
        >
          {th
            ? "🔥+🧪 ร้อน + VOC สูง (11.2°C · VOC 350)"
            : "🔥+🧪 Warm + High VOC (11.2°C · VOC 350)"}
        </button>
      </div>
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
            temp_celsius ({th ? "เว้นว่าง = null" : "blank = null"})
            <input
              type="number"
              step="any"
              value={temp}
              onChange={(e) => setTemp(e.target.value)}
            />
          </label>
          <label>
            voc_index ({th ? "≥250 แจ้งเตือน" : "≥250 alerts"})
            <input
              type="number"
              step="any"
              value={voc}
              onChange={(e) => setVoc(e.target.value)}
            />
          </label>
          <label>
            light_ldr
            <input
              type="number"
              step="any"
              value={light}
              onChange={(e) => setLight(e.target.value)}
            />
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
            {th ? "ส่งค่า Telemetry" : "Send Telemetry"}
          </button>
        </div>
      </form>
    </section>
  );
}
