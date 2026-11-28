import { RotateCcw } from "lucide-react";
import { useCallback } from "react";
import {
  Link,
  Navigate,
  useLocation,
  useNavigate,
  useParams,
} from "react-router-dom";
import { StatusAlert } from "@/components/status-alert";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { useFridgeRoom } from "@/features/fridges/useFridgeRoom";
import { words } from "@/i18n/words";
import type { Fridge, Language } from "@/lib/types";
import { FridgeBottomNav } from "./FridgeBottomNav";
import { FridgeNavBar } from "./FridgeNavBar";
import { FridgeWorkspaceRoutes } from "./FridgeWorkspaceRoutes";
import { buildNavItems } from "./nav-items";

function FridgeWorkspace({
  fridge,
  fridges,
  language,
  onFridgesChanged,
  onAccessLost,
}: {
  fridge: Fridge;
  fridges: Fridge[];
  language: Language;
  onFridgesChanged: () => void;
  onAccessLost: () => void;
}) {
  const th = language === "th";
  const t = words[language];
  const location = useLocation();
  const room = useFridgeRoom(fridge.id, fridge.latest, onAccessLost);
  const base = "/fridges/" + encodeURIComponent(fridge.id);
  const simQuery =
    fridge.role === "owner" &&
    new URLSearchParams(location.search).get("sim") === "1";

  if (
    simQuery &&
    !location.pathname.endsWith("/sim") &&
    !location.pathname.endsWith("/simulator")
  ) {
    return <Navigate to={base + "/sim"} replace />;
  }

  const navItems = buildNavItems(fridge, base, language);
  const needsReconnect =
    room.connectionState === "reconnecting" ||
    room.connectionState === "closed";
  const hasLoadedData =
    room.inventory !== null ||
    room.latest !== null ||
    room.heartbeat !== undefined;
  const hasLoadError =
    room.errors.inventory ||
    room.errors.readings ||
    room.errors.status ||
    room.errors.doors;
  const isInitialLoadFailure = !hasLoadedData && hasLoadError;

  return (
    <>
      <div className="flex min-w-0 flex-1 flex-col gap-5 pb-4 md:pb-0">
        {needsReconnect && (
          <StatusAlert
            variant={isInitialLoadFailure ? "destructive" : "warning"}
            action={
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={room.reloadAll}
              >
                <RotateCcw size={15} aria-hidden="true" />
                {isInitialLoadFailure
                  ? th
                    ? "ลองใหม่"
                    : "Retry"
                  : th
                    ? "เชื่อมต่อใหม่"
                    : "Refresh"}
              </Button>
            }
          >
            {isInitialLoadFailure ? t.failed : t.wsReconnectingNote}
          </StatusAlert>
        )}

        <FridgeNavBar
          fridge={fridge}
          fridges={fridges}
          navItems={navItems}
          connectionState={room.connectionState}
          showConnectionPill={!needsReconnect}
          language={language}
        />

        <FridgeWorkspaceRoutes
          fridge={fridge}
          hasMultipleFridges={fridges.length > 1}
          base={base}
          room={room}
          language={language}
          onFridgesChanged={onFridgesChanged}
        />
      </div>

      <FridgeBottomNav fridgeName={fridge.name} navItems={navItems} />
    </>
  );
}

export function FridgePage({
  fridges,
  language,
  onFridgesChanged,
}: {
  fridges: Fridge[];
  language: Language;
  onFridgesChanged: () => void;
}) {
  const { fridgeId } = useParams();
  const navigate = useNavigate();
  const fridge = fridges.find((entry) => entry.id === fridgeId);
  const t = words[language];

  const handleAccessLost = useCallback(() => {
    onFridgesChanged();
    void navigate("/fridges", { replace: true });
  }, [navigate, onFridgesChanged]);

  if (!fridge) {
    return (
      <StatusAlert
        action={
          <Link
            className={buttonVariants({ variant: "outline", size: "sm" })}
            to="/fridges"
          >
            {language === "th" ? "กลับหน้าตู้เย็นทั้งหมด" : "All fridges"}
          </Link>
        }
      >
        {t.missingFridge}
      </StatusAlert>
    );
  }

  return (
    <FridgeWorkspace
      key={fridge.id}
      fridge={fridge}
      fridges={fridges}
      language={language}
      onFridgesChanged={onFridgesChanged}
      onAccessLost={handleAccessLost}
    />
  );
}
