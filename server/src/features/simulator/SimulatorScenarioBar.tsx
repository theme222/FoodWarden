import { AlertTriangle, CheckCircle2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { categories } from "@/i18n/words";
import {
  buildHourlyTelemetryCurve,
  buildSustainedTelemetryBatch,
  dateOffsetIso,
} from "./simulator-helpers";
import { DEMO_SETUP_FOODS } from "./simulator-presets";
import type {
  SimulatorRequestSpec,
  SimulatorSender,
} from "./useSimulatorSender";

export function SimulatorScenarioBar({
  fridgeId,
  sender,
  th,
}: {
  fridgeId: string;
  sender: SimulatorSender;
  th: boolean;
}) {
  async function setupDemoFridge() {
    const nowS = Math.floor(Date.now() / 1000);
    const requests: SimulatorRequestSpec[] = [
      {
        endpoint: "/api/status",
        payload: {
          nodes: [
            { node_id: "C0", last_seen_s: nowS },
            { node_id: "F0", last_seen_s: nowS },
            { node_id: "D0", last_seen_s: nowS },
          ],
        },
      },
      {
        endpoint: "/api/telemetry",
        payload: {
          samples: buildHourlyTelemetryCurve("F0", 4.0, 82, 18, nowS, 6),
        },
      },
      {
        endpoint: "/api/door_events",
        payload: {
          events: [{ node_id: "D0", timestamp_s: nowS, status: "SUCCESS" }],
        },
      },
      ...DEMO_SETUP_FOODS.map((item) => ({
        endpoint: "/api/inventory/checkin",
        headers: { "Idempotency-Key": crypto.randomUUID() },
        payload: {
          name_th: item.nameTh,
          name_en: item.nameEn,
          category: item.category,
          category_th: categories[item.category],
          estimated_shelf_life_days: Math.max(0, item.daysOffset),
          estimated_expiry_date: dateOffsetIso(item.daysOffset),
          storage_recommendation_th: item.storageTh,
          storage_recommendation_en: item.storageEn,
          image_storage_path: `/storage/food_crops/${fridgeId}/demo_${crypto.randomUUID()}.jpg`,
          confidence: 0.96,
        },
      })),
    ];
    await sender.runScenario(
      requests,
      th
        ? "ตั้งค่าตู้เย็นพร้อมสาธิตเรียบร้อยแล้ว (อุปกรณ์ + กราฟ + อาหาร 3 ชิ้น)"
        : "Demo fridge initialized (devices + chart + 3 FEFO foods)",
    );
  }

  async function triggerEmergencyDrill() {
    const nowS = Math.floor(Date.now() / 1000);
    const requests: SimulatorRequestSpec[] = [
      {
        endpoint: "/api/telemetry",
        payload: {
          samples: buildSustainedTelemetryBatch("F0", 11.2, 340, 850, nowS),
        },
      },
      {
        endpoint: "/api/door_events",
        payload: {
          events: [
            {
              node_id: "D0",
              timestamp_s: nowS,
              status: "OBSTRUCTION_ERROR",
            },
          ],
        },
      },
    ];
    await sender.runScenario(
      requests,
      th
        ? "ส่งสถานการณ์ฉุกเฉินครบแล้ว (ร้อน + VOC 15 นาที + ประตูติดขัด)"
        : "Emergency drill triggered (15m heat/VOC + door obstruction)",
    );
  }

  async function resetAllClear() {
    const nowS = Math.floor(Date.now() / 1000);
    const requests: SimulatorRequestSpec[] = [
      {
        endpoint: "/api/status",
        payload: {
          nodes: [
            { node_id: "C0", last_seen_s: nowS },
            { node_id: "F0", last_seen_s: nowS },
            { node_id: "D0", last_seen_s: nowS },
          ],
        },
      },
      {
        endpoint: "/api/telemetry",
        payload: {
          samples: [
            {
              node_id: "F0",
              timestamp_s: nowS,
              temp_celsius: 4.0,
              voc_index: 75,
              light_ldr: 18,
            },
          ],
        },
      },
      {
        endpoint: "/api/door_events",
        payload: {
          events: [{ node_id: "D0", timestamp_s: nowS, status: "SUCCESS" }],
        },
      },
    ];
    await sender.runScenario(
      requests,
      th
        ? "รีเซ็ตสถานะทุกอุปกรณ์และค่าเซนเซอร์กลับสู่ปกติแล้ว"
        : "All nodes, sensors, and door restored to normal",
    );
  }

  return (
    <div className="flex flex-col gap-2 border-t border-border/70 pt-3">
      <div className="text-xs font-semibold text-muted-foreground">
        {th
          ? "ชุดสาธิตด่วน 1 คลิก (Quick Demo Scenarios)"
          : "One-Click Demo Scenarios"}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="primary"
          size="wrap"
          disabled={sender.busy}
          onClick={() => void setupDemoFridge()}
        >
          <Sparkles size={15} aria-hidden="true" />
          {th ? "ตั้งค่าพร้อม Demo (ครบชุด)" : "Setup Demo Fridge"}
        </Button>
        <Button
          type="button"
          variant="softDanger"
          size="wrap"
          disabled={sender.busy}
          onClick={() => void triggerEmergencyDrill()}
        >
          <AlertTriangle size={15} aria-hidden="true" />
          {th ? "จำลองเหตุฉุกเฉิน (ครบเกณฑ์ LINE)" : "Emergency Drill"}
        </Button>
        <Button
          type="button"
          variant="softFresh"
          size="wrap"
          disabled={sender.busy}
          onClick={() => void resetAllClear()}
        >
          <CheckCircle2 size={15} aria-hidden="true" />
          {th ? "กลับสู่สถานะปกติ" : "All Clear"}
        </Button>
      </div>
    </div>
  );
}
