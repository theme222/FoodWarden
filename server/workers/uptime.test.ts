import { describe, expect, it } from "vitest";
import { queryUptime, summarizeUptime } from "./lib/uptime";

function report(receivedS: number, gatewayS: number, sensorS: number | null) {
  return {
    received_s: receivedS,
    gateway_seen_s: gatewayS,
    nodes_json: JSON.stringify([
      { node_id: "C0", last_seen_s: gatewayS },
      { node_id: "F0", last_seen_s: sensorS },
    ]),
  };
}

describe("uptime history", () => {
  it("counts report time and distinguishes a known gateway outage from missing downstream evidence", () => {
    const nodes = summarizeUptime(
      [report(50, 50, 50), report(100, 100, 50)],
      0,
      600,
      300,
    );
    expect(nodes.find((node) => node.id === "C0")?.buckets).toEqual([
      { online: 231, offline: 19, unknown: 50 },
      { online: 0, offline: 300, unknown: 0 },
    ]);
    expect(nodes.find((node) => node.id === "F0")?.buckets).toEqual([
      { online: 231, offline: 0, unknown: 69 },
      { online: 0, offline: 0, unknown: 300 },
    ]);
    expect(nodes.find((node) => node.id === "D0")?.buckets).toEqual([
      { online: 0, offline: 0, unknown: 300 },
      { online: 0, offline: 0, unknown: 300 },
    ]);
  });
  it("uses a longer freshness threshold for the sleeping fridge sensor and keeps distinct nodes", () => {
    const reports = [50, 200, 350, 500, 625, 700].map((time) =>
      report(time, time, 50),
    );
    const nodes = summarizeUptime(reports, 0, 900, 300);
    expect(nodes.find((node) => node.id === "F0")?.buckets[2]).toEqual({
      online: 51,
      offline: 230,
      unknown: 19,
    });
  });

  it("supports requestedEndS clamping and returns earliestS / latestActiveS bounds", async () => {
    const nowS = 1_800_500_000;
    const requestedEndS = nowS - 100_000;
    const earliestS = nowS - 300_000;
    const latestS = nowS - 110_000;
    const preparedSql: string[] = [];
    const fakeDb = {
      prepare(sql: string) {
        preparedSql.push(sql);
        return {
          bind(..._params: unknown[]) {
            return { sql, params: _params };
          },
        };
      },
      async batch(statements: { sql: string }[]) {
        return statements.map((stmt) => {
          if (stmt.sql.includes("MIN(received_s)")) {
            return {
              results: [{ earliest_s: earliestS, latest_s: latestS }],
              success: true,
              meta: {},
            };
          }
          if (stmt.sql.includes("received_s>=?")) {
            return {
              results: [report(latestS, latestS, latestS)],
              success: true,
              meta: {},
            };
          }
          return { results: [], success: true, meta: {} };
        });
      },
    } as unknown as D1Database;

    const historical = await queryUptime(
      fakeDb,
      "fridge-1",
      "24h",
      nowS,
      requestedEndS,
    );
    expect(historical.endS).toBe(requestedEndS);
    expect(historical.startS).toBe(requestedEndS - 86_400);
    expect(historical.earliestS).toBe(earliestS);
    expect(historical.latestActiveS).toBe(latestS);
    expect(
      historical.nodes
        .find((n) => n.id === "C0")
        ?.buckets.some((b) => b.online > 0),
    ).toBe(true);
    expect(preparedSql.some((s) => s.includes("MIN(received_s)"))).toBe(true);

    const clampedFuture = await queryUptime(
      fakeDb,
      "fridge-1",
      "24h",
      nowS,
      nowS + 99_999,
    );
    expect(clampedFuture.endS).toBe(nowS);

    const sixHour = await queryUptime(fakeDb, "fridge-1", "6h", nowS);
    expect(sixHour.bucketS).toBe(300);
    expect(sixHour.endS - sixHour.startS).toBe(21_600);
    expect(sixHour.nodes.find((n) => n.id === "C0")?.buckets).toHaveLength(72);
  });
});
