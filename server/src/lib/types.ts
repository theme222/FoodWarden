export type Language = "th" | "en";
export type MemberRole = "owner" | "member";
export type ColorTheme = "green" | "blue" | "pink";

export type DoorEventStatus =
  | "CLOSING"
  | "SUCCESS"
  | "OBSTRUCTION_ERROR"
  | "ABORTED"
  | "TIMEOUT_ERROR"
  | "FAULT_LOCKOUT"
  | "CONTRADICTION_ERROR";

export interface Fridge {
  id: string;
  name: string;
  role: MemberRole;
  lastSeenS: number;
  latest: Sample | null;
  inventoryCount?: number | null;
  expiringSoonCount?: number | null;
}

export interface Sample {
  nodeId: string;
  timeS: number;
  temperature: number | null;
  voc: number | null;
  light: number | null;
}

export interface StatusNode {
  id: string;
  reported: boolean;
  reportedS: number | null;
  lastKnownS: number | null;
}

export interface Heartbeat {
  gatewaySeenS: number;
  receivedS: number;
  nodes: StatusNode[];
}

export interface DoorEvent {
  nodeId: string;
  timestampS: number;
  status: DoorEventStatus;
}

export interface Food {
  id: string;
  nameEn: string;
  nameTh: string;
  expiry: string;
  category: string;
  adviceEn: string;
  adviceTh: string;
  hasPhoto: boolean;
  checkInTimestampS?: number | null;
  confidence?: number | null;
  checkInSource?: "CAMERA" | "WEB_MANUAL" | null;
}

export interface FridgeMember {
  email: string;
  role: MemberRole;
  addedAtS: number;
}

export interface FridgeSettings {
  id: string;
  name: string;
  lineTargetId: string | null;
  gatewayToken: string;
  hasGeminiApiKey: boolean;
  members: FridgeMember[];
}

export type FridgeRoomEvent =
  | { type: "line_settings_changed" }
  | { type: "connected"; fridgeId: string }
  | { type: "telemetry"; samples: Sample[]; lastSeenS: number }
  | { type: "status"; status: Heartbeat }
  | { type: "door_events"; events: DoorEvent[] }
  | {
      type: "inventory_changed";
      action: "created" | "updated" | "deleted";
      itemId: string;
    }
  | { type: "member_revoked"; email: string }
  | { type: "fridge_deleted" };
