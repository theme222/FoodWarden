import { contactState, type ContactState } from "@/lib/node-contact";
import { statusTree } from "@/lib/parsers";
import type { Heartbeat, Language, StatusNode } from "@/lib/types";

export type DeviceHealthTier = "ok" | "late" | "off" | "unknown";

function contactStateToTier(state: ContactState): DeviceHealthTier {
  if (state === "recent") return "ok";
  if (state === "stale") return "late";
  if (state === "waiting") return "unknown";
  return "off";
}

export interface DeviceHealthSummary {
  nodes: Array<{
    node: StatusNode;
    state: ContactState;
    tier: DeviceHealthTier;
  }>;
  allOk: boolean;
  healthyCount: number;
  degradedNodeIds: string[];
  firstDegradedId: string | null;
}

export function summarizeDeviceHealth(
  heartbeat: Heartbeat | null,
  nowS: number,
): DeviceHealthSummary {
  const nodes = statusTree(heartbeat).map((node) => {
    const state = contactState(node, heartbeat, nowS);
    return {
      node,
      state,
      tier: contactStateToTier(state),
    };
  });
  const healthyCount = nodes.filter((entry) => entry.tier === "ok").length;
  const degradedNodeIds = nodes
    .filter((entry) => entry.tier === "late" || entry.tier === "off")
    .map((entry) => entry.node.id);
  return {
    nodes,
    allOk: heartbeat !== null && healthyCount === nodes.length,
    healthyCount,
    degradedNodeIds,
    firstDegradedId: degradedNodeIds[0] ?? null,
  };
}

export function deviceHelpTip(
  nodeId: string,
  state: ContactState,
  language: Language,
): string | null {
  if (state === "recent" || state === "waiting") return null;
  const th = language === "th";
  if (state === "gatewayMissing") {
    return th
      ? "กล้องเกตเวย์ (C0) ยังไม่ส่งรายงานล่าสุด ตรวจสอบปลั๊กไฟและ Wi-Fi ของเกตเวย์"
      : "Gateway C0 has stopped checking in. Check the Pi-top power cable and Wi-Fi connection.";
  }
  if (nodeId.startsWith("C")) {
    return th
      ? "รีสตาร์ท Raspberry Pi Gateway หรือตรวจสอบ Gateway Token ในหน้าตั้งค่า"
      : "Check Gateway Wi-Fi and verify the Gateway Bearer Token in Settings.";
  }
  if (nodeId.startsWith("F")) {
    return th
      ? "เซนเซอร์ในตู้เย็น (F0) ส่งข้อมูลผ่าน Bluetooth ทุก 5 นาที หากหายนานให้ตรวจแบตเตอรี่ภายในตู้"
      : "Fridge sensor F0 sleeps ~5 min between BLE updates. Check battery charge if missing over 10 min.";
  }
  return th
    ? "ตัวปิดประตู (D0) ใช้ไฟบ้าน 12V และ Wi-Fi MQTT ตรวจปลั๊กไฟและระยะแขนกลปิดประตู"
    : "Door closer D0 requires 12V power and local Wi-Fi MQTT. Check power adapter and arm alignment.";
}

export function tierBadge(tier: DeviceHealthTier, language: Language): string {
  const th = language === "th";
  if (tier === "ok") return th ? "ปกติ" : "OK";
  if (tier === "late") return th ? "ช้า" : "Slow";
  if (tier === "off") return th ? "ขาดการติดต่อ" : "No reply";
  return th ? "รอข้อมูล" : "Not seen";
}
