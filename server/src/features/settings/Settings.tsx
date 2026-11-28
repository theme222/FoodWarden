import { RotateCcw } from "lucide-react";
import { StatusAlert } from "@/components/status-alert";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { LineConnection } from "@/features/line/LineConnection";
import type { Language } from "@/lib/types";
import { ConnectionsAccordion } from "./ConnectionsAccordion";
import { MemberSettings } from "./MemberSettings";
import {
  DangerZone,
  FamilySetupGuide,
  GeneralSettings,
} from "./SetupAndGeneralSettings";
import { useSettings } from "./useSettings";
import type { SettingsView } from "./useSettings";

export function Settings(props: {
  fridgeId: string;
  language: Language;
  onFridgesChanged: () => void;
  hasDevices?: boolean;
}) {
  const controller = useSettings(props);
  const { t, settings, loading, loadSettings, notice, error } = controller;
  const th = props.language === "th";

  if (loading)
    return (
      <div className="settings">
        <output className="sr-only">{t.loading}</output>
        <Skeleton className="h-9 w-40" />
        <Skeleton className="h-36 w-full" />
        <Skeleton className="h-44 w-full" />
      </div>
    );
  if (!settings) {
    return (
      <StatusAlert
        action={
          <button
            type="button"
            className="btn sm"
            onClick={() => void loadSettings()}
          >
            <RotateCcw size={15} aria-hidden="true" />
            {th ? "ลองใหม่" : "Retry"}
          </button>
        }
      >
        {error ?? t.failed}
      </StatusAlert>
    );
  }

  const view: SettingsView = {
    ...controller,
    settings,
    language: props.language,
    fridgeId: props.fridgeId,
    hasDevices: Boolean(props.hasDevices),
  };

  return (
    <div className="settings">
      <h1>{t.settings}</h1>
      {notice && (
        <output>
          <Badge variant="lime">{notice}</Badge>
        </output>
      )}
      {error && <StatusAlert>{error}</StatusAlert>}
      <GeneralSettings view={view} />
      {!view.hasDevices && <FamilySetupGuide view={view} />}
      <MemberSettings view={view} />
      <LineConnection
        language={props.language}
        fridgeId={props.fridgeId}
        fridgeName={settings.name}
      />
      <ConnectionsAccordion view={view} />
      <DangerZone view={view} />
    </div>
  );
}
