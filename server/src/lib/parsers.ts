import type {
  DoorEvent,
  DoorEventStatus,
  Food,
  Fridge,
  FridgeMember,
  FridgeRoomEvent,
  FridgeSettings,
  Heartbeat,
  Sample,
  StatusNode,
} from "./types";

const DOOR_STATUSES = new Set<DoorEventStatus>([
  "CLOSING",
  "SUCCESS",
  "OBSTRUCTION_ERROR",
  "ABORTED",
  "TIMEOUT_ERROR",
  "FAULT_LOCKOUT",
  "CONTRADICTION_ERROR",
]);

function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function number(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function epoch(value: unknown): number | null {
  const time = number(value);
  return time !== null &&
    Number.isSafeInteger(time) &&
    time >= 0 &&
    time <= 253402300799
    ? time
    : null;
}

export function readSample(value: unknown): Sample | null {
  const data = record(value);
  const timeS = epoch(data.timestamp_s);
  const nodeId = text(data.node_id);
  if (timeS === null || !nodeId) return null;
  const temperature = number(data.temp_celsius);
  const voc = number(data.voc_index);
  const light = number(data.light_ldr);
  return {
    nodeId,
    timeS,
    temperature:
      temperature !== null && temperature !== -32768 ? temperature : null,
    voc: voc !== null && voc >= 1 && voc <= 500 ? voc : null,
    light: light !== null && light >= 0 && light <= 4095 ? light : null,
  };
}

function readFridge(id: string, value: unknown): Fridge {
  const data = record(value);
  return {
    id,
    name: text(data.name).trim() || id,
    role: data.role === "owner" ? "owner" : "member",
    lastSeenS: epoch(data.last_seen_s) ?? 0,
    latest: readSample(data.last_telemetry),
    inventoryCount: number(data.inventory_count),
    expiringSoonCount: number(data.expiring_soon_count),
  };
}

export function readFridgeList(value: unknown): Fridge[] {
  const fridges = record(value).fridges;
  if (!Array.isArray(fridges)) throw new Error("Invalid fridge list");
  return (fridges as unknown[]).flatMap((entry) => {
    const fridge = record(entry);
    return typeof fridge.id === "string" ? [readFridge(fridge.id, fridge)] : [];
  });
}

export function readBucket(value: unknown): Sample[] {
  const samples = record(value).samples;
  if (!Array.isArray(samples)) return [];
  return (samples as unknown[])
    .map(readSample)
    .filter((sample): sample is Sample => sample !== null);
}

export interface TelemetryPage {
  samples: Sample[];
  total: number | null;
  page: number | null;
  pageSize: number | null;
  totalPages: number | null;
}

export function readTelemetryPage(value: unknown): TelemetryPage {
  const data = record(value);
  return {
    samples: readBucket(value),
    total: number(data.total),
    page: number(data.page),
    pageSize: number(data.pageSize),
    totalPages: number(data.totalPages),
  };
}

function readHeartbeat(value: unknown): Heartbeat | null {
  const data = record(value);
  const receivedS = epoch(data.received_s);
  const gatewaySeenS = epoch(data.gateway_seen_s);
  if (
    receivedS === null ||
    gatewaySeenS === null ||
    !Array.isArray(data.nodes)
  ) {
    return null;
  }
  const nodes = (data.nodes as unknown[])
    .map((entry) => {
      const node = record(entry);
      return {
        id: text(node.node_id),
        reported: true,
        reportedS: epoch(node.last_seen_s),
        lastKnownS: epoch(node.last_known_seen_s),
      };
    })
    .filter((node) => node.id !== "");
  return { gatewaySeenS, receivedS, nodes };
}

export function readStatusResponse(value: unknown): Heartbeat | null {
  const status = record(value).status;
  if (status === null || status === undefined) return null;
  return readHeartbeat(status);
}

export function readFood(id: string, value: unknown): Food {
  const data = record(value);
  const checkInSource =
    data.check_in_source === "CAMERA" || data.check_in_source === "WEB_MANUAL"
      ? data.check_in_source
      : null;
  return {
    id,
    nameEn: text(data.name_en),
    nameTh: text(data.name_th),
    expiry: text(data.estimated_expiry_date),
    category: text(data.category),
    adviceEn: text(data.storage_recommendation_en),
    adviceTh: text(data.storage_recommendation_th),
    hasPhoto: text(data.image_storage_path) !== "",
    checkInTimestampS: epoch(data.check_in_timestamp_s),
    confidence: number(data.confidence),
    checkInSource,
  };
}

export function readInventoryList(value: unknown): Food[] {
  const items = record(value).items;
  if (!Array.isArray(items)) throw new Error("Invalid inventory response");
  return (items as unknown[]).flatMap((entry) => {
    const row = record(entry);
    const id = text(row.id);
    return id ? [readFood(id, row)] : [];
  });
}

function readDoorEvent(value: unknown): DoorEvent | null {
  const data = record(value);
  const nodeId = text(data.node_id);
  const timestampS = epoch(data.timestamp_s);
  const status = text(data.status) as DoorEventStatus;
  if (!nodeId || timestampS === null || !DOOR_STATUSES.has(status)) {
    return null;
  }
  return { nodeId, timestampS, status };
}

export function readDoorEventList(value: unknown): DoorEvent[] {
  const events = record(value).events;
  if (!Array.isArray(events)) return [];
  return (events as unknown[])
    .map(readDoorEvent)
    .filter((event): event is DoorEvent => event !== null);
}

export function readFridgeSettings(value: unknown): FridgeSettings {
  const data = record(value);
  const id = text(data.id);
  const name = text(data.name);
  const gatewayToken = text(data.gateway_token);
  if (!id || !name || !gatewayToken || !Array.isArray(data.members)) {
    throw new Error("Invalid fridge settings");
  }
  const members: FridgeMember[] = (data.members as unknown[]).flatMap(
    (entry) => {
      const m = record(entry);
      const email = text(m.email);
      if (!email) return [];
      return [
        {
          email,
          role: m.role === "owner" ? "owner" : "member",
          addedAtS: epoch(m.added_at_s) ?? 0,
        },
      ];
    },
  );
  return {
    id,
    name,
    lineTargetId:
      typeof data.line_target_id === "string" && data.line_target_id.trim()
        ? data.line_target_id
        : null,
    gatewayToken,
    hasGeminiApiKey: data.has_gemini_api_key === true,
    members,
  };
}

export function mergeTelemetrySamples(
  existing: Sample[],
  incoming: Sample[],
  nowS: number,
): Sample[] {
  const minTimeS = Math.max(0, nowS - 3600);
  const deduped = new Map<string, Sample>();
  for (const sample of existing) {
    if (sample.timeS >= minTimeS) {
      const key = `${sample.nodeId}\0${sample.timeS}`;
      if (!deduped.has(key)) deduped.set(key, sample);
    }
  }
  for (const sample of incoming) {
    if (sample.timeS >= minTimeS) {
      const key = `${sample.nodeId}\0${sample.timeS}`;
      if (!deduped.has(key)) deduped.set(key, sample);
    }
  }
  return [...deduped.values()]
    .sort((a, b) => a.timeS - b.timeS || a.nodeId.localeCompare(b.nodeId))
    .slice(-2000);
}

export function mergeDoorEvents(
  existing: DoorEvent[],
  incoming: DoorEvent[],
): DoorEvent[] {
  const deduped = new Map<string, DoorEvent>();
  for (const event of [...incoming, ...existing]) {
    const key = `${event.nodeId}\0${event.timestampS}\0${event.status}`;
    if (!deduped.has(key)) deduped.set(key, event);
  }
  return [...deduped.values()]
    .sort(
      (a, b) => b.timestampS - a.timestampS || a.nodeId.localeCompare(b.nodeId),
    )
    .slice(0, 50);
}

export function parseFridgeRoomEvent(raw: string): FridgeRoomEvent | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  const data = record(parsed);
  switch (data.type) {
    case "line_settings_changed":
      return { type: "line_settings_changed" };
    case "connected": {
      const fridgeId = text(data.fridgeId);
      return fridgeId ? { type: "connected", fridgeId } : null;
    }
    case "telemetry": {
      const samples = Array.isArray(data.samples)
        ? (data.samples as unknown[])
            .map(readSample)
            .filter((s): s is Sample => s !== null)
        : [];
      const lastSeenS = epoch(data.last_seen_s) ?? 0;
      return { type: "telemetry", samples, lastSeenS };
    }
    case "status": {
      const status = readHeartbeat(data.status);
      return status ? { type: "status", status } : null;
    }
    case "door_events": {
      const events = Array.isArray(data.events)
        ? (data.events as unknown[])
            .map(readDoorEvent)
            .filter((e): e is DoorEvent => e !== null)
        : [];
      return { type: "door_events", events };
    }
    case "inventory_changed": {
      const action = data.action;
      const itemId = text(data.itemId);
      if (
        (action === "created" ||
          action === "updated" ||
          action === "deleted") &&
        itemId
      ) {
        return { type: "inventory_changed", action, itemId };
      }
      return null;
    }
    case "member_revoked": {
      const email = text(data.email);
      return email ? { type: "member_revoked", email } : null;
    }
    case "fridge_deleted":
      return { type: "fridge_deleted" };
    default:
      return null;
  }
}

export function statusTree(heartbeat: Heartbeat | null): StatusNode[] {
  const nodes = new Map<string, StatusNode>(
    ["C0", "F0", "D0"].map(
      (id) =>
        [
          id,
          {
            id,
            reported: false,
            reportedS: null,
            lastKnownS: null,
          } satisfies StatusNode,
        ] as const,
    ),
  );
  for (const node of heartbeat?.nodes ?? []) nodes.set(node.id, node);
  return [...nodes.values()];
}
