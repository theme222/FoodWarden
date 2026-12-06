import { ExternalLink } from "lucide-react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button-variants";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { FridgeRoomState } from "@/features/fridges/useFridgeRoom";
import { words } from "@/i18n/words";
import type { Language } from "@/lib/types";
import { useNow } from "@/lib/use-now";
import {
  PreviewDevicesTab,
  PreviewLogsTab,
  PreviewOverviewTab,
} from "./SimulatorPreviewTabs";
import type { SimulatorSender } from "./useSimulatorSender";

export function SimulatorLivePreview({
  fridgeId,
  fridgeName,
  room,
  sender,
  language,
}: {
  fridgeId: string;
  fridgeName: string;
  room: FridgeRoomState;
  sender: SimulatorSender;
  language: Language;
}) {
  const th = language === "th";
  const t = words[language];
  const now = useNow();
  const base = `/fridges/${encodeURIComponent(fridgeId)}`;

  return (
    <Card size="compact" className="min-w-0 lg:sticky lg:top-20">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-xs font-semibold text-muted-foreground">
            {th ? "หน้าจอตู้เย็นจริง (Live UI Preview)" : "Live Fridge Preview"}
          </div>
          <h3 className="m-0 truncate text-base font-bold text-foreground">
            {fridgeName}
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant={room.connectionState === "live" ? "fresh" : "soon"}>
            {room.connectionState === "live"
              ? `● ${t.wsLive}`
              : t.wsReconnecting}
          </Badge>
          <Link
            to={base}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <ExternalLink size={14} aria-hidden="true" />
            {th ? "เปิดตู้" : "Open"}
          </Link>
        </div>
      </div>

      <Tabs defaultValue="overview" className="min-w-0">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="overview">
            {th ? "ภาพรวม" : "Overview"}
          </TabsTrigger>
          <TabsTrigger value="devices">{th ? "อุปกรณ์" : "Devices"}</TabsTrigger>
          <TabsTrigger value="logs">{`Log (${sender.logs.length})`}</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-3">
          <PreviewOverviewTab
            base={base}
            room={room}
            now={now}
            sender={sender}
            language={language}
          />
        </TabsContent>
        <TabsContent value="devices" className="mt-3">
          <PreviewDevicesTab room={room} now={now} language={language} />
        </TabsContent>
        <TabsContent value="logs" className="mt-3">
          <PreviewLogsTab sender={sender} language={language} />
        </TabsContent>
      </Tabs>
    </Card>
  );
}
