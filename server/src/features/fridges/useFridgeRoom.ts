import {
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import useSWR, { useSWRConfig } from "swr";
import {
  getJson,
  isAccessError,
  isAuthError,
  isMembershipAccessError,
  swrOptions,
} from "@/lib/api";
import {
  mergeDoorEvents,
  mergeTelemetrySamples,
  parseFridgeRoomEvent,
  readBucket,
  readDoorEventList,
  readInventoryList,
  readStatusResponse,
} from "@/lib/parsers";
import type { DoorEvent, Food, Heartbeat, Sample } from "@/lib/types";

export type SocketConnectionState =
  "connecting" | "live" | "reconnecting" | "closed";

export interface FridgeRoomState {
  inventory: Food[] | null;
  history: Sample[] | null;
  latest: Sample | null;
  heartbeat: Heartbeat | null | undefined;
  doorEvents: DoorEvent[] | null;
  errors: {
    inventory: boolean;
    readings: boolean;
    status: boolean;
    doors: boolean;
  };
  reloadReadings: () => void;
  reloadStatus: () => void;
  reloadDoors: () => void;
  connectionState: SocketConnectionState;
  reloadInventory: () => void;
  reloadAll: () => void;
}

export function useFridgeRoom(
  fridgeId: string,
  initialLatest: Sample | null,
  onAccessLost?: (reason: "revoked" | "deleted") => void,
): FridgeRoomState {
  const base = `/api/fridges/${encodeURIComponent(fridgeId)}`;
  const { mutate: mutateCache } = useSWRConfig();
  const inventory = useSWR(
    `${base}/inventory`,
    (url) => getJson(url, readInventoryList),
    swrOptions,
  );
  const history = useSWR(
    `${base}/telemetry?range=1h`,
    (url) => getJson(url, readBucket),
    swrOptions,
  );
  const status = useSWR(
    `${base}/status`,
    (url) => getJson(url, readStatusResponse),
    swrOptions,
  );
  const doors = useSWR(
    `${base}/door_events?limit=25`,
    (url) => getJson(url, readDoorEventList),
    swrOptions,
  );
  const [connectionState, setConnectionState] =
    useState<SocketConnectionState>("connecting");

  const { mutate: mutateInventory } = inventory;
  const { mutate: mutateHistory } = history;
  const { mutate: mutateStatus } = status;
  const { mutate: mutateDoors } = doors;

  const revalidatingCountRef = useRef(0);
  const pendingRevalidateRef = useRef(false);
  const authExpiredRef = useRef(false);
  const haltSocketRef = useRef<(() => void) | null>(null);

  const reloadAll = useCallback(async () => {
    revalidatingCountRef.current += 1;
    try {
      await Promise.allSettled([
        mutateInventory(),
        mutateHistory(),
        mutateStatus(),
        mutateDoors(),
      ]);
    } finally {
      revalidatingCountRef.current -= 1;
      if (revalidatingCountRef.current === 0 && pendingRevalidateRef.current) {
        pendingRevalidateRef.current = false;
        void Promise.allSettled([
          mutateInventory(),
          mutateHistory(),
          mutateStatus(),
          mutateDoors(),
        ]);
      }
    }
  }, [mutateInventory, mutateHistory, mutateStatus, mutateDoors]);

  const notifyAccessLost = useEffectEvent((reason: "revoked" | "deleted") =>
    onAccessLost?.(reason),
  );
  const revalidate = useEffectEvent(() => void reloadAll());

  const reloadInventory = useCallback(async () => {
    await Promise.allSettled([
      mutateInventory(),
      mutateCache(`${base}/favorites`),
      mutateCache("/api/fridges"),
    ]);
  }, [mutateInventory, mutateCache, base]);

  const applyEvent = useEffectEvent(
    (event: ReturnType<typeof parseFridgeRoomEvent>) => {
      if (!event) return;
      switch (event.type) {
        case "line_settings_changed":
          void mutateCache(`${base}/line`);
          void mutateCache(`${base}/settings`);
          break;
        case "telemetry":
          // Revalidate while the first snapshot is loading so a streamed sample cannot discard history.
          if (history.data === undefined) {
            void mutateHistory().catch(() => {});
            break;
          }
          if (revalidatingCountRef.current > 0) {
            pendingRevalidateRef.current = true;
          }
          void mutateHistory(
            (previous) =>
              mergeTelemetrySamples(
                previous ?? [],
                event.samples,
                Math.floor(Date.now() / 1000),
              ),
            { revalidate: false },
          );
          break;
        case "status":
          void mutateStatus(
            (previous) =>
              previous && previous.gatewaySeenS >= event.status.gatewaySeenS
                ? previous
                : event.status,
            { revalidate: false },
          );
          break;
        case "door_events":
          if (doors.data === undefined) {
            void mutateDoors().catch(() => {});
            break;
          }
          if (revalidatingCountRef.current > 0) {
            pendingRevalidateRef.current = true;
          }
          void mutateDoors(
            (previous) => mergeDoorEvents(previous ?? [], event.events),
            { revalidate: false },
          );
          break;
        case "inventory_changed":
          void reloadInventory();
          break;
        case "member_revoked":
          setConnectionState("closed");
          notifyAccessLost("revoked");
          break;
        case "fridge_deleted":
          setConnectionState("closed");
          notifyAccessLost("deleted");
          break;
      }
    },
  );
  const errorsList = [
    inventory.error,
    history.error,
    status.error,
    doors.error,
  ];
  const authError = errorsList.find(isAuthError);
  const membershipError = errorsList.find(isMembershipAccessError);
  const terminalError = errorsList.find(isAccessError);

  useEffect(() => {
    if (membershipError) {
      notifyAccessLost(membershipError.status === 404 ? "deleted" : "revoked");
    }
  }, [membershipError]);

  useEffect(() => {
    if (authError) {
      authExpiredRef.current = true;
      haltSocketRef.current?.();
    } else {
      authExpiredRef.current = false;
    }
  }, [authError]);

  useEffect(() => {
    let disposed = false;
    let revoked = false;
    let socket: WebSocket | null = null;
    let pingTimer: number | undefined;
    let pongTimer: number | undefined;
    let reconnectTimer: number | undefined;
    let attempt = 0;

    function clearTimers() {
      window.clearInterval(pingTimer);
      window.clearTimeout(pongTimer);
      window.clearTimeout(reconnectTimer);
      pingTimer = undefined;
      pongTimer = undefined;
      reconnectTimer = undefined;
    }

    function sendPingWithDeadline(ws: WebSocket) {
      if (ws.readyState !== WebSocket.OPEN) return;
      window.clearTimeout(pongTimer);
      ws.send("ping");
      pongTimer = window.setTimeout(() => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.close(4000, "Pong timeout");
        }
      }, 10_000);
    }

    haltSocketRef.current = () => {
      clearTimers();
      socket?.close(1000, "Auth expired");
    };

    function connect(reconnect: boolean) {
      if (disposed || revoked || authExpiredRef.current) return;
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const ws = new WebSocket(
        `${protocol}//${window.location.host}${base}/ws`,
      );
      socket = ws;
      ws.addEventListener("open", () => {
        if (disposed || revoked || authExpiredRef.current || ws !== socket) {
          ws.close(1000, "Disposed");
          return;
        }
        attempt = 0;
        setConnectionState("live");
        if (reconnect) revalidate();
        window.clearInterval(pingTimer);
        pingTimer = window.setInterval(() => {
          sendPingWithDeadline(ws);
        }, 25_000);
      });
      ws.addEventListener("message", (event) => {
        if (ws !== socket) return;
        window.clearTimeout(pongTimer);
        pongTimer = undefined;
        if (
          disposed ||
          revoked ||
          authExpiredRef.current ||
          typeof event.data !== "string" ||
          event.data === "pong"
        )
          return;
        const parsed = parseFridgeRoomEvent(event.data);
        if (
          parsed?.type === "member_revoked" ||
          parsed?.type === "fridge_deleted"
        )
          revoked = true;
        applyEvent(parsed);
      });
      ws.addEventListener("close", (event) => {
        if (ws !== socket) return;
        window.clearInterval(pingTimer);
        window.clearTimeout(pongTimer);
        pingTimer = undefined;
        pongTimer = undefined;
        if (disposed || revoked || authExpiredRef.current) return;
        if (event.code === 4003 || event.code === 4004) {
          revoked = true;
          setConnectionState("closed");
          notifyAccessLost(event.code === 4003 ? "revoked" : "deleted");
          return;
        }
        setConnectionState("reconnecting");
        const baseDelay = Math.min(15_000, 1000 * 2 ** attempt++);
        const jitteredDelay = Math.round(
          baseDelay * (0.75 + Math.random() * 0.5),
        );
        reconnectTimer = window.setTimeout(() => connect(true), jitteredDelay);
      });
    }

    function handleResume() {
      if (disposed || revoked || authExpiredRef.current) return;
      if (document.visibilityState === "hidden") return;
      if (socket && socket.readyState === WebSocket.OPEN) {
        sendPingWithDeadline(socket);
        return;
      }
      if (!socket || socket.readyState === WebSocket.CLOSED) {
        window.clearTimeout(reconnectTimer);
        reconnectTimer = undefined;
        setConnectionState("connecting");
        connect(true);
      }
    }

    window.addEventListener("online", handleResume);
    document.addEventListener("visibilitychange", handleResume);
    connect(false);
    return () => {
      disposed = true;
      haltSocketRef.current = null;
      window.removeEventListener("online", handleResume);
      document.removeEventListener("visibilitychange", handleResume);
      clearTimers();
      socket?.close(1000, "Cleanup");
    };
  }, [base]);

  const latest = (history.data ?? []).reduce<Sample | null>(
    (best, sample) => (!best || sample.timeS > best.timeS ? sample : best),
    initialLatest,
  );
  return {
    inventory: terminalError ? null : (inventory.data ?? null),
    history: terminalError ? null : (history.data ?? null),
    latest: terminalError ? null : latest,
    heartbeat: terminalError ? null : status.data,
    doorEvents: terminalError ? null : (doors.data ?? null),
    errors: {
      inventory: Boolean(inventory.error),
      readings: Boolean(history.error),
      status: Boolean(status.error),
      doors: Boolean(doors.error),
    },
    reloadReadings: () => void mutateHistory().catch(() => {}),
    reloadStatus: () => void mutateStatus().catch(() => {}),
    reloadDoors: () => void mutateDoors().catch(() => {}),
    connectionState: terminalError ? "closed" : connectionState,
    reloadInventory,
    reloadAll: () => {
      void reloadAll();
    },
  };
}
