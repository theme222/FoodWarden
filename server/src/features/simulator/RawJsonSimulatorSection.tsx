import { useState } from "react";
import type { FormEvent } from "react";
import { RAW_ENDPOINTS, sampleRawPayload } from "./simulator-helpers";
import type { RawEndpoint } from "./simulator-helpers";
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
    <section className="sim-panel" aria-labelledby="sim-raw-title">
      <h3 id="sim-raw-title">
        {th
          ? "5. ส่ง Raw JSON กำหนดเอง (Custom Raw Gateway Request)"
          : "5. Custom Raw Gateway JSON"}
      </h3>
      <form onSubmit={(event) => void submit(event)}>
        <div className="sim-grid">
          <label>
            Endpoint
            <select
              value={endpoint}
              onChange={(e) => setEndpoint(e.target.value as RawEndpoint)}
            >
              {RAW_ENDPOINTS.map((candidate) => (
                <option key={candidate} value={candidate}>
                  {candidate}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label>
          JSON Body
          <textarea
            rows={7}
            value={rawJson}
            onChange={(e) => setRawJson(e.target.value)}
            spellCheck={false}
          />
        </label>
        <div className="form-actions">
          <button
            type="button"
            className="secondary"
            disabled={sender.busy}
            onClick={() => setRawJson(sampleRawPayload(endpoint, fridgeId))}
          >
            {th ? "โหลดตัวอย่าง JSON" : "Load sample JSON"}
          </button>
          <button type="submit" className="primary" disabled={sender.busy}>
            {th ? "ส่ง Raw JSON" : "Send Raw JSON"}
          </button>
        </div>
      </form>
    </section>
  );
}
