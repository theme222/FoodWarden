import { summarizeDeviceHealth } from "../../src/features/devices/device-health";
import {
  bangkokDateIso,
  filterAndSortInventory,
} from "../../src/features/inventory/inventory-selectors";
import type {
  InventoryFilter,
  InventorySort,
} from "../../src/features/inventory/inventory-selectors";
import { toggleSeriesSafely } from "../../src/features/monitoring/kpi-selectors";
import type {
  ChartRange,
  SeriesKey,
} from "../../src/features/monitoring/kpi-selectors";
import { mergeDoorEvents, mergeTelemetrySamples } from "../../src/lib/parsers";
import type {
  ColorTheme,
  DoorEvent,
  Food,
  Fridge,
  FridgeRoomEvent,
  Heartbeat,
  Language,
  Sample,
} from "../../src/lib/types";

/**
 * Piecewise chart Y coordinate pinning each series threshold `limit` at 70% height
 * (bottom 70% = normal zone, top 30% = danger band above threshold).
 */
export function piecewiseNormalizedY(
  value: number,
  limit: number,
  max: number,
  top: number,
  bottom: number,
): number {
  const safeTop = Number.isFinite(top) ? top : 0;
  const safeBottom =
    Number.isFinite(bottom) && bottom > safeTop ? bottom : safeTop + 100;
  const ih = safeBottom - safeTop;
  const yl = safeBottom - 0.7 * ih;
  if (
    !Number.isFinite(value) ||
    value <= 0 ||
    !Number.isFinite(limit) ||
    limit <= 0
  ) {
    return safeBottom;
  }
  if (value <= limit) {
    return safeBottom - (value / limit) * 0.7 * ih;
  }
  const safeMax = Number.isFinite(max) && max > limit ? max : limit * 1.5;
  const clampedRatio = Math.min(1, (value - limit) / (safeMax - limit));
  return yl - clampedRatio * 0.3 * ih;
}

export function clampScrubberIndex(
  index: number | null,
  length: number,
): number | null {
  if (length <= 0) return null;
  if (index === null || !Number.isFinite(index)) return length - 1;
  return Math.max(0, Math.min(length - 1, Math.trunc(index)));
}

interface SeriesSummaryStats {
  key: SeriesKey;
  count: number;
  avg: number | null;
  max: number | null;
  aboveLimitCount: number;
}

export function computeSeriesStats(
  points: readonly Sample[],
  key: SeriesKey,
  limit: number,
): SeriesSummaryStats {
  let sum = 0;
  let count = 0;
  let maxVal: number | null = null;
  let aboveLimitCount = 0;
  for (const point of points) {
    const v = point[key];
    if (v === null || !Number.isFinite(v)) continue;
    sum += v;
    count++;
    if (maxVal === null || v > maxVal) maxVal = v;
    if (v > limit) aboveLimitCount++;
  }
  return {
    key,
    count,
    avg: count > 0 ? sum / count : null,
    max: maxVal,
    aboveLimitCount,
  };
}

interface DailyDoorBucket {
  dateIso: string;
  labelEn: string;
  labelTh: string;
  count: number;
  isToday: boolean;
}

const WEEKDAY_FMT_EN = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  timeZone: "UTC",
});
const WEEKDAY_FMT_TH = new Intl.DateTimeFormat("th-TH", {
  weekday: "short",
  timeZone: "UTC",
});

export function computeDailyDoorCounts(
  doorEvents: readonly DoorEvent[],
  nowS: number,
  days = 7,
): DailyDoorBucket[] {
  const safeDays = Math.max(1, Math.min(30, Math.trunc(days)));
  const todayIso = bangkokDateIso(nowS);
  const todayMs = Date.parse(`${todayIso}T00:00:00Z`);
  const counts = new Map<string, number>();

  for (let offset = safeDays - 1; offset >= 0; offset--) {
    const iso = new Date(todayMs - offset * 86_400_000)
      .toISOString()
      .slice(0, 10);
    counts.set(iso, 0);
  }
  for (const event of doorEvents) {
    const iso = bangkokDateIso(event.timestampS);
    const prev = counts.get(iso);
    if (prev !== undefined) counts.set(iso, prev + 1);
  }

  return [...counts.entries()].map(([dateIso, count]) => {
    const d = new Date(`${dateIso}T00:00:00Z`);
    return {
      dateIso,
      labelEn: WEEKDAY_FMT_EN.format(d),
      labelTh: WEEKDAY_FMT_TH.format(d),
      count,
      isToday: dateIso === todayIso,
    };
  });
}

export type AppRoute =
  "login" | "hub" | "food" | "charts" | "devices" | "me" | "settings";

export interface DashboardMachineState {
  nowS: number;
  signedIn: boolean;
  route: AppRoute;
  colorTheme: ColorTheme;
  language: Language;
  fridges: Fridge[];
  activeFridgeId: string | null;
  room: {
    inventory: Food[];
    history: Sample[];
    latest: Sample | null;
    heartbeat: Heartbeat | null;
    doorEvents: DoorEvent[];
    connectionState: "connecting" | "live" | "reconnecting" | "closed";
    loadError: boolean;
  };
  inventoryUi: {
    search: string;
    category: string;
    filter: InventoryFilter;
    sort: InventorySort;
    favoritesOnly: boolean;
    favoriteCategories: string[];
    favoriteFoodKeys: string[];
    selecting: boolean;
    selectedIds: string[];
    bulkFailedIds: string[];
    undoItem: Food | null;
    undoExpiresAtS: number | null;
  };
  chartsUi: {
    range: ChartRange;
    activeNode: string;
    enabledSeries: SeriesKey[];
    scrubberIndex: number | null;
    selectedDoor: DoorEvent | null;
  };
  devicesUi: {
    expandedNodeId: string | null;
  };
  editingDraft: {
    itemId: string | null;
    dirtyNameEn: string;
  };
}

export type DashboardEvent =
  | { type: "SIGN_IN"; fridges: Fridge[] }
  | { type: "SIGN_OUT" }
  | { type: "NAVIGATE"; route: AppRoute; fridgeId?: string }
  | { type: "SET_THEME"; colorTheme: ColorTheme }
  | { type: "SET_LANGUAGE"; language: Language }
  | { type: "SET_FRIDGES"; fridges: Fridge[] }
  | { type: "WS_CONNECTED" }
  | { type: "WS_DISCONNECTED" }
  | { type: "WS_EVENT"; event: FridgeRoomEvent }
  | { type: "LOAD_ERROR" }
  | { type: "RETRY_LOAD" }
  | { type: "SET_SEARCH"; search: string }
  | { type: "SET_CATEGORY"; category: string }
  | { type: "SET_FILTER"; filter: InventoryFilter }
  | { type: "SET_SORT"; sort: InventorySort }
  | { type: "TOGGLE_FAVORITES_ONLY" }
  | { type: "RESET_FILTERS" }
  | { type: "TOGGLE_SELECTING"; enabled?: boolean }
  | { type: "TOGGLE_SELECT_GROUP"; itemIds: string[] }
  | { type: "SELECT_ALL_VISIBLE"; itemIds: string[] }
  | {
      type: "BULK_MUTATION_RESULT";
      succeededIds: string[];
      failedIds: string[];
    }
  | { type: "ADD_FOOD_ITEM"; item: Food }
  | { type: "TAKE_OUT_ITEM"; itemId: string }
  | { type: "UNDO_TAKE_OUT" }
  | { type: "TICK_CLOCK"; deltaS: number }
  | { type: "SET_CHART_RANGE"; range: ChartRange }
  | { type: "SET_CHART_NODE"; nodeId: string }
  | { type: "TOGGLE_CHART_SERIES"; series: SeriesKey }
  | { type: "SET_SCRUBBER"; index: number | null }
  | { type: "SELECT_DOOR_EVENT"; door: DoorEvent | null }
  | { type: "EXPAND_DEVICE"; nodeId: string | null }
  | { type: "SWITCH_EDIT_ITEM"; itemId: string | null }
  | { type: "UPDATE_EDIT_DRAFT"; nameEn: string };

export function initialDashboardState(nowS: number): DashboardMachineState {
  return {
    nowS,
    signedIn: false,
    route: "login",
    colorTheme: "green",
    language: "th",
    fridges: [],
    activeFridgeId: null,
    room: {
      inventory: [],
      history: [],
      latest: null,
      heartbeat: null,
      doorEvents: [],
      connectionState: "connecting",
      loadError: false,
    },
    inventoryUi: {
      search: "",
      category: "",
      filter: "all",
      sort: "expiry",
      favoritesOnly: false,
      favoriteCategories: [],
      favoriteFoodKeys: [],
      selecting: false,
      selectedIds: [],
      bulkFailedIds: [],
      undoItem: null,
      undoExpiresAtS: null,
    },
    chartsUi: {
      range: "24h",
      activeNode: "F0",
      enabledSeries: ["temperature", "voc", "light"],
      scrubberIndex: null,
      selectedDoor: null,
    },
    devicesUi: {
      expandedNodeId: null,
    },
    editingDraft: {
      itemId: null,
      dirtyNameEn: "",
    },
  };
}

function activeChartNodePoints(state: DashboardMachineState): Sample[] {
  const nodes = [...new Set(state.room.history.map((s) => s.nodeId))].sort();
  const nodeId = nodes.includes(state.chartsUi.activeNode)
    ? state.chartsUi.activeNode
    : (nodes[0] ?? state.chartsUi.activeNode);
  return state.room.history.filter((s) => s.nodeId === nodeId);
}

export function reduceDashboardEvent(
  state: DashboardMachineState,
  event: DashboardEvent,
): DashboardMachineState {
  switch (event.type) {
    case "SIGN_IN": {
      const firstId = event.fridges[0]?.id ?? null;
      return {
        ...state,
        signedIn: true,
        fridges: event.fridges,
        activeFridgeId: firstId,
        route: "hub",
      };
    }
    case "SIGN_OUT":
      return {
        ...initialDashboardState(state.nowS),
        colorTheme: state.colorTheme,
        language: state.language,
      };
    case "NAVIGATE": {
      const targetId = event.fridgeId ?? state.activeFridgeId;
      const health = summarizeDeviceHealth(state.room.heartbeat, state.nowS);
      return {
        ...state,
        route: state.signedIn ? event.route : "login",
        activeFridgeId: targetId,
        devicesUi:
          event.route === "devices"
            ? { expandedNodeId: health.firstDegradedId }
            : state.devicesUi,
      };
    }
    case "SET_THEME":
      return { ...state, colorTheme: event.colorTheme };
    case "SET_LANGUAGE":
      return { ...state, language: event.language };
    case "SET_FRIDGES": {
      const stillHasActive =
        state.activeFridgeId !== null &&
        event.fridges.some((f) => f.id === state.activeFridgeId);
      return {
        ...state,
        fridges: event.fridges,
        activeFridgeId: stillHasActive ? state.activeFridgeId : null,
        route:
          !stillHasActive &&
          state.route !== "login" &&
          state.route !== "me" &&
          state.route !== "hub"
            ? "hub"
            : state.route,
      };
    }
    case "WS_CONNECTED":
      return {
        ...state,
        room: { ...state.room, connectionState: "live", loadError: false },
      };
    case "WS_DISCONNECTED":
      return {
        ...state,
        room: { ...state.room, connectionState: "reconnecting" },
      };
    case "LOAD_ERROR":
      return {
        ...state,
        room: { ...state.room, loadError: true },
      };
    case "RETRY_LOAD":
      return {
        ...state,
        room: {
          ...state.room,
          loadError: false,
          connectionState:
            state.room.connectionState === "closed"
              ? "connecting"
              : state.room.connectionState,
        },
      };
    case "WS_EVENT": {
      const ev = event.event;
      if (ev.type === "telemetry") {
        const merged = mergeTelemetrySamples(
          state.room.history,
          ev.samples,
          state.nowS,
        );
        const latest = merged.reduce<Sample | null>(
          (best, s) => (!best || s.timeS > best.timeS ? s : best),
          state.room.latest,
        );
        const nextState: DashboardMachineState = {
          ...state,
          room: { ...state.room, history: merged, latest },
        };
        const len = activeChartNodePoints(nextState).length;
        return {
          ...nextState,
          chartsUi: {
            ...nextState.chartsUi,
            scrubberIndex: clampScrubberIndex(
              nextState.chartsUi.scrubberIndex,
              len,
            ),
          },
        };
      }
      if (ev.type === "status") {
        const prev = state.room.heartbeat;
        const nextHeartbeat =
          prev && prev.gatewaySeenS >= ev.status.gatewaySeenS
            ? prev
            : ev.status;
        return {
          ...state,
          room: { ...state.room, heartbeat: nextHeartbeat },
        };
      }
      if (ev.type === "door_events") {
        return {
          ...state,
          room: {
            ...state.room,
            doorEvents: mergeDoorEvents(state.room.doorEvents, ev.events),
          },
        };
      }
      if (ev.type === "member_revoked" || ev.type === "fridge_deleted") {
        const remainingFridges =
          ev.type === "fridge_deleted" && state.activeFridgeId
            ? state.fridges.filter((f) => f.id !== state.activeFridgeId)
            : state.fridges;
        return {
          ...state,
          fridges: remainingFridges,
          activeFridgeId: null,
          route: state.signedIn ? "hub" : "login",
          room: { ...state.room, connectionState: "closed" },
        };
      }
      return state;
    }
    case "SET_SEARCH":
      return {
        ...state,
        inventoryUi: { ...state.inventoryUi, search: event.search },
      };
    case "SET_CATEGORY":
      return {
        ...state,
        inventoryUi: { ...state.inventoryUi, category: event.category },
      };
    case "SET_FILTER":
      return {
        ...state,
        inventoryUi: { ...state.inventoryUi, filter: event.filter },
      };
    case "SET_SORT":
      return {
        ...state,
        inventoryUi: { ...state.inventoryUi, sort: event.sort },
      };
    case "TOGGLE_FAVORITES_ONLY":
      return {
        ...state,
        inventoryUi: {
          ...state.inventoryUi,
          favoritesOnly: !state.inventoryUi.favoritesOnly,
        },
      };
    case "RESET_FILTERS":
      return {
        ...state,
        inventoryUi: {
          ...state.inventoryUi,
          search: "",
          category: "",
          filter: "all",
          favoritesOnly: false,
        },
      };
    case "TOGGLE_SELECTING": {
      const nextSelecting = event.enabled ?? !state.inventoryUi.selecting;
      return {
        ...state,
        inventoryUi: {
          ...state.inventoryUi,
          selecting: nextSelecting,
          selectedIds: nextSelecting ? state.inventoryUi.selectedIds : [],
          bulkFailedIds: nextSelecting ? state.inventoryUi.bulkFailedIds : [],
        },
      };
    }
    case "TOGGLE_SELECT_GROUP": {
      const set = new Set(state.inventoryUi.selectedIds);
      const allSelected = event.itemIds.every((id) => set.has(id));
      for (const id of event.itemIds) {
        if (allSelected) set.delete(id);
        else set.add(id);
      }
      return {
        ...state,
        inventoryUi: { ...state.inventoryUi, selectedIds: [...set] },
      };
    }
    case "SELECT_ALL_VISIBLE":
      return {
        ...state,
        inventoryUi: {
          ...state.inventoryUi,
          selecting: true,
          selectedIds: [...new Set(event.itemIds)],
        },
      };
    case "BULK_MUTATION_RESULT": {
      const succeeded = new Set(event.succeededIds);
      const validIds = new Set(state.room.inventory.map((i) => i.id));
      const remaining = state.inventoryUi.selectedIds.filter(
        (id) => !succeeded.has(id) && validIds.has(id),
      );
      return {
        ...state,
        inventoryUi: {
          ...state.inventoryUi,
          selectedIds: remaining,
          bulkFailedIds: event.failedIds.filter((id) => validIds.has(id)),
        },
      };
    }
    case "ADD_FOOD_ITEM": {
      const exists = state.room.inventory.some((i) => i.id === event.item.id);
      if (exists) return state;
      return {
        ...state,
        room: {
          ...state.room,
          inventory: [...state.room.inventory, event.item],
        },
      };
    }
    case "TAKE_OUT_ITEM": {
      const target =
        state.room.inventory.find((i) => i.id === event.itemId) ?? null;
      if (!target) return state;
      const nextInventory = state.room.inventory.filter(
        (i) => i.id !== event.itemId,
      );
      const nextSelected = state.inventoryUi.selectedIds.filter(
        (id) => id !== event.itemId,
      );
      return {
        ...state,
        room: { ...state.room, inventory: nextInventory },
        inventoryUi: {
          ...state.inventoryUi,
          selectedIds: nextSelected,
          undoItem: target,
          undoExpiresAtS: state.nowS + 6,
        },
      };
    }
    case "UNDO_TAKE_OUT": {
      const undo = state.inventoryUi.undoItem;
      const expires = state.inventoryUi.undoExpiresAtS;
      if (!undo || expires === null || state.nowS > expires) {
        return {
          ...state,
          inventoryUi: {
            ...state.inventoryUi,
            undoItem: null,
            undoExpiresAtS: null,
          },
        };
      }
      const alreadyThere = state.room.inventory.some((i) => i.id === undo.id);
      return {
        ...state,
        room: {
          ...state.room,
          inventory: alreadyThere
            ? state.room.inventory
            : [...state.room.inventory, undo],
        },
        inventoryUi: {
          ...state.inventoryUi,
          undoItem: null,
          undoExpiresAtS: null,
        },
      };
    }
    case "TICK_CLOCK": {
      const nextNow = state.nowS + Math.max(0, Math.trunc(event.deltaS));
      const undoExpired =
        state.inventoryUi.undoExpiresAtS !== null &&
        nextNow > state.inventoryUi.undoExpiresAtS;
      const prunedHistory = mergeTelemetrySamples(
        state.room.history,
        [],
        nextNow,
      );
      const nextState: DashboardMachineState = {
        ...state,
        nowS: nextNow,
        room: { ...state.room, history: prunedHistory },
        inventoryUi: undoExpired
          ? { ...state.inventoryUi, undoItem: null, undoExpiresAtS: null }
          : state.inventoryUi,
      };
      const len = activeChartNodePoints(nextState).length;
      return {
        ...nextState,
        chartsUi: {
          ...nextState.chartsUi,
          scrubberIndex: clampScrubberIndex(
            nextState.chartsUi.scrubberIndex,
            len,
          ),
        },
      };
    }
    case "SET_CHART_RANGE":
      return {
        ...state,
        chartsUi: {
          ...state.chartsUi,
          range: event.range,
          scrubberIndex: null,
          selectedDoor: null,
        },
      };
    case "SET_CHART_NODE":
      return {
        ...state,
        chartsUi: {
          ...state.chartsUi,
          activeNode: event.nodeId,
          scrubberIndex: null,
        },
      };
    case "TOGGLE_CHART_SERIES":
      return {
        ...state,
        chartsUi: {
          ...state.chartsUi,
          enabledSeries: toggleSeriesSafely(
            state.chartsUi.enabledSeries,
            event.series,
          ),
        },
      };
    case "SET_SCRUBBER": {
      const len = activeChartNodePoints(state).length;
      return {
        ...state,
        chartsUi: {
          ...state.chartsUi,
          scrubberIndex: clampScrubberIndex(event.index, len),
        },
      };
    }
    case "SELECT_DOOR_EVENT":
      return {
        ...state,
        chartsUi: { ...state.chartsUi, selectedDoor: event.door },
      };
    case "EXPAND_DEVICE":
      return {
        ...state,
        devicesUi: { expandedNodeId: event.nodeId },
      };
    case "SWITCH_EDIT_ITEM":
      return {
        ...state,
        editingDraft: { itemId: event.itemId, dirtyNameEn: "" },
      };
    case "UPDATE_EDIT_DRAFT":
      return {
        ...state,
        editingDraft: { ...state.editingDraft, dirtyNameEn: event.nameEn },
      };
  }
}

interface RecoveryAction {
  id:
    | "retry_load"
    | "reconnect_ws"
    | "clear_filters"
    | "add_food"
    | "retry_bulk"
    | "inspect_devices"
    | "back_to_hub";
  labelEn: string;
  labelTh: string;
}

/**
 * First Failure Test selector (Product Design Psychology Ch. 30):
 * Every error, disconnect, empty-filter, or degraded state must offer at least one
 * concrete next action so users never experience a dead end.
 */
export function deriveRecoveryActions(
  state: DashboardMachineState,
): RecoveryAction[] {
  const actions: RecoveryAction[] = [];

  if (state.room.loadError) {
    actions.push({
      id: "retry_load",
      labelEn: "Retry loading",
      labelTh: "ลองโหลดใหม่",
    });
  }
  if (
    state.signedIn &&
    state.activeFridgeId &&
    (state.room.connectionState === "reconnecting" ||
      state.room.connectionState === "closed")
  ) {
    actions.push({
      id: "reconnect_ws",
      labelEn: "Refresh live connection",
      labelTh: "เชื่อมต่อใหม่",
    });
  }
  if (state.signedIn && !state.activeFridgeId && state.route !== "hub") {
    actions.push({
      id: "back_to_hub",
      labelEn: "Back to my fridges",
      labelTh: "กลับไปหน้าตู้เย็นทั้งหมด",
    });
  }

  const filtered = filterAndSortInventory(state.room.inventory, {
    search: state.inventoryUi.search,
    category: state.inventoryUi.category,
    filter: state.inventoryUi.filter,
    sort: state.inventoryUi.sort,
    favoritesOnly: state.inventoryUi.favoritesOnly,
    favoriteCategories: new Set(state.inventoryUi.favoriteCategories),
    favoriteFoodKeys: new Set(state.inventoryUi.favoriteFoodKeys),
    nowS: state.nowS,
    language: state.language,
  });
  const hasFilters =
    Boolean(state.inventoryUi.search.trim()) ||
    Boolean(state.inventoryUi.category) ||
    state.inventoryUi.filter !== "all" ||
    state.inventoryUi.favoritesOnly;

  if (filtered.visible.length === 0) {
    if (state.room.inventory.length > 0 && hasFilters) {
      actions.push({
        id: "clear_filters",
        labelEn: "Reset filters",
        labelTh: "ล้างตัวกรอง",
      });
    } else if (state.room.inventory.length === 0) {
      actions.push({
        id: "add_food",
        labelEn: "Add food",
        labelTh: "เพิ่มอาหาร",
      });
    }
  }

  if (state.inventoryUi.bulkFailedIds.length > 0) {
    actions.push({
      id: "retry_bulk",
      labelEn: "Retry remaining items",
      labelTh: "ลองรายการที่เหลืออีกครั้ง",
    });
  }

  const health = summarizeDeviceHealth(state.room.heartbeat, state.nowS);
  if (health.degradedNodeIds.length > 0) {
    actions.push({
      id: "inspect_devices",
      labelEn: "Check device status",
      labelTh: "ตรวจสอบอุปกรณ์",
    });
  }

  return actions;
}
