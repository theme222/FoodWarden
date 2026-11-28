import {
  ChartNoAxesCombined,
  Network,
  Settings2,
  Utensils,
} from "lucide-react";
import type { SocketConnectionState } from "@/features/fridges/useFridgeRoom";
import { words } from "@/i18n/words";
import type { Fridge, Language } from "@/lib/types";

export interface WorkspaceNavItem {
  to: string;
  end: boolean;
  icon: typeof Utensils;
  label: string;
  fullLabel: string;
}

export function connectionLabel(
  state: SocketConnectionState,
  language: Language,
): string {
  const t = words[language];
  switch (state) {
    case "live":
      return t.wsLive;
    case "reconnecting":
      return t.wsReconnecting;
    default:
      return t.wsConnecting;
  }
}

export function buildNavItems(
  fridge: Fridge,
  base: string,
  language: Language,
): WorkspaceNavItem[] {
  const t = words[language];
  const items: WorkspaceNavItem[] = [
    {
      to: base,
      end: true,
      icon: Utensils,
      label: t.navFood,
      fullLabel: t.food,
    },
    {
      to: base + "/monitoring",
      end: false,
      icon: ChartNoAxesCombined,
      label: t.navMonitor,
      fullLabel: t.navMonitor,
    },
    {
      to: base + "/devices",
      end: false,
      icon: Network,
      label: t.navDevices,
      fullLabel: t.devices,
    },
  ];
  if (fridge.role === "owner") {
    items.push({
      to: base + "/settings",
      end: false,
      icon: Settings2,
      label: t.navSettings,
      fullLabel: t.settings,
    });
  }
  return items;
}
