import { RotateCcw } from "lucide-react";
import { StatusAlert } from "@/components/status-alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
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
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void loadSettings()}
          >
            <RotateCcw size={15} aria-hidden="true" />
            {th ? "ลองใหม่" : "Retry"}
          </Button>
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
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <h1 className="m-0 text-xl font-bold tracking-tight text-foreground sm:text-2xl">
        {t.settings}
      </h1>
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
