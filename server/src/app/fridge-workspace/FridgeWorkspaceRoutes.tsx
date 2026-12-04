import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { Skeleton } from "@/components/ui/skeleton";
import { Devices } from "@/features/devices/Devices";
import { Dashboard, ItemPage } from "@/features/fridges/DashboardPage";
import type { FridgeRoomState } from "@/features/fridges/useFridgeRoom";
import { AddFood } from "@/features/inventory/AddFood";
import { words } from "@/i18n/words";
import type { Fridge, Language } from "@/lib/types";
import { MonitoringLayout, MonitoringRedirect } from "./MonitoringLayout";

const Settings = lazy(() =>
  import("@/features/settings/Settings").then((module) => ({
    default: module.Settings,
  })),
);
const GatewaySimulatorPage = lazy(() =>
  import("@/features/simulator/GatewaySimulator").then((module) => ({
    default: module.GatewaySimulatorPage,
  })),
);
const Activity = lazy(() =>
  import("@/features/monitoring/Activity").then((module) => ({
    default: module.Activity,
  })),
);
const Charts = lazy(() =>
  import("@/features/monitoring/Charts").then((module) => ({
    default: module.Charts,
  })),
);

export function FridgeWorkspaceRoutes({
  fridge,
  hasMultipleFridges,
  base,
  room,
  language,
  onFridgesChanged,
}: {
  fridge: Fridge;
  hasMultipleFridges: boolean;
  base: string;
  room: FridgeRoomState;
  language: Language;
  onFridgesChanged: () => void;
}) {
  const t = words[language];
  const isOwner = fridge.role === "owner";

  return (
    <Routes>
      <Route
        index
        element={
          <Dashboard
            fridge={fridge}
            hasMultipleFridges={hasMultipleFridges}
            room={room}
            language={language}
          />
        }
      />
      <Route
        path="monitoring"
        element={<MonitoringLayout base={base} language={language} />}
      >
        <Route
          index
          element={
            <Charts
              language={language}
              fridgeId={fridge.id}
              latest={room.latest}
            />
          }
        />
        <Route
          path="history"
          element={<Activity fridgeId={fridge.id} language={language} />}
        />
      </Route>
      <Route
        path="charts"
        element={<MonitoringRedirect to={base + "/monitoring"} />}
      />
      <Route
        path="history"
        element={<MonitoringRedirect to={base + "/monitoring/history"} />}
      />
      <Route
        path="devices"
        element={
          <Devices
            fridgeId={fridge.id}
            heartbeat={room.heartbeat}
            doorEvents={room.doorEvents}
            error={room.errors.status}
            onRetryStatus={room.reloadStatus}
            doorError={room.errors.doors}
            onRetryDoors={room.reloadDoors}
            language={language}
          />
        }
      />
      <Route
        path="food/add"
        element={
          <AddFood
            key={fridge.id}
            fridgeId={fridge.id}
            language={language}
            onAdded={room.reloadInventory}
          />
        }
      />
      <Route
        path="food/:itemId"
        element={<ItemPage fridge={fridge} room={room} language={language} />}
      />
      <Route
        path="settings"
        element={
          isOwner ? (
            <Suspense
              fallback={
                <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
                  <output className="sr-only">{t.loading}</output>
                  <Skeleton className="h-9 w-40" />
                  <Skeleton className="h-36 w-full" />
                  <Skeleton className="h-44 w-full" />
                </div>
              }
            >
              <Settings
                fridgeId={fridge.id}
                language={language}
                onFridgesChanged={onFridgesChanged}
                hasDevices={Boolean(room.heartbeat?.nodes.length)}
              />
            </Suspense>
          ) : (
            <Navigate to={base} replace />
          )
        }
      />
      <Route
        path="sim"
        element={
          isOwner ? (
            <Suspense
              fallback={
                <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
                  <output className="sr-only">{t.loading}</output>
                  <Skeleton className="h-32 w-full" />
                </div>
              }
            >
              <GatewaySimulatorPage
                fridgeId={fridge.id}
                fridgeName={fridge.name}
                room={room}
                language={language}
              />
            </Suspense>
          ) : (
            <Navigate to={base} replace />
          )
        }
      />
      <Route
        path="simulator"
        element={<Navigate to={base + "/sim"} replace />}
      />
      <Route path="*" element={<Navigate to={base} replace />} />
    </Routes>
  );
}
