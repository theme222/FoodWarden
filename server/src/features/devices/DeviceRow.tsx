import { Collapsible } from "@base-ui/react/collapsible";
import { AlertTriangle, Check, ChevronDown, HelpCircle, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { words } from "@/i18n/words";
import { localTimestamp } from "@/lib/format";
import type { Language } from "@/lib/types";
import { deviceHelpTip } from "./device-health";
import type { DeviceHealthSummary } from "./device-health";
import { tierBadge } from "./FridgeSchematic";

function nodeTitle(nodeId: string, language: Language): string {
  const t = words[language];
  if (nodeId.startsWith("C")) return t.gateway;
  if (nodeId.startsWith("F")) return t.fridgeSensor;
  if (nodeId.startsWith("D")) return t.doorCloser;
  return t.otherDevice;
}

const deviceBadgeVariants = {
  ok: "fresh",
  late: "soon",
  off: "expired",
  unknown: "neutral",
} as const;

export function DeviceRow({
  entry,
  language,
  expanded,
  onToggle,
}: {
  entry: DeviceHealthSummary["nodes"][number];
  language: Language;
  expanded: boolean;
  onToggle: () => void;
}) {
  const t = words[language];
  const { node, state, tier } = entry;
  const helpTip = deviceHelpTip(node.id, state, language);
  const title = nodeTitle(node.id, language);

  return (
    <Collapsible.Root
      id={`dev-${node.id}`}
      open={expanded}
      onOpenChange={onToggle}
    >
      <Collapsible.Trigger className="group/device grid min-h-14 w-full cursor-pointer grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 rounded-lg px-3 py-2 text-start text-foreground outline-none focus-visible:outline-2 focus-visible:-outline-offset-3 focus-visible:outline-ring aria-[expanded=false]:hover:bg-secondary sm:gap-x-3 @sm:grid-cols-[auto_minmax(0,1fr)_auto_auto]">
        <span
          className="row-span-2 grid size-8 shrink-0 place-items-center rounded-lg bg-secondary text-muted-foreground @sm:row-span-1"
          aria-hidden="true"
        >
          {tier === "ok" ? (
            <Check size={18} />
          ) : tier === "late" ? (
            <AlertTriangle size={18} />
          ) : tier === "off" ? (
            <X size={18} />
          ) : (
            <HelpCircle size={18} />
          )}
        </span>
        <span className="min-w-0">
          <span className="block wrap-anywhere">
            <strong className="font-semibold">{title}</strong>{" "}
            <span className="text-sm text-muted-foreground tabular-nums">
              {node.id}
            </span>
          </span>
          <span className="block text-sm text-muted-foreground">
            {t[state]}
          </span>
        </span>
        <Badge
          variant={deviceBadgeVariants[tier]}
          size="compact"
          className="col-start-2 row-start-2 @sm:col-start-3 @sm:row-start-1"
        >
          {tierBadge(tier, language)}
        </Badge>
        <ChevronDown
          size={16}
          aria-hidden="true"
          className="col-start-3 row-span-2 row-start-1 text-muted-foreground group-aria-expanded/device:rotate-180 @sm:col-start-4 @sm:row-span-1"
        />
      </Collapsible.Trigger>

      <Collapsible.Panel className="px-3 pb-3">
        <div className="grid gap-2 border-t border-border px-1 pt-3 text-sm">
          {helpTip && <p>{helpTip}</p>}
          <dl className="grid grid-cols-1 items-baseline gap-x-3 gap-y-1 tabular-nums sm:grid-cols-[auto_1fr]">
            <dt className="text-muted-foreground">{t.lastActive}</dt>
            <dd className="m-0 wrap-anywhere">
              {node.lastKnownS === null ? (
                t.unknown
              ) : (
                <time dateTime={new Date(node.lastKnownS * 1000).toISOString()}>
                  {localTimestamp(node.lastKnownS, language)}
                </time>
              )}
            </dd>
            {node.reportedS !== null && node.reportedS !== node.lastKnownS && (
              <>
                <dt className="text-muted-foreground">{t.reportedTime}</dt>
                <dd className="m-0 wrap-anywhere">
                  <time
                    dateTime={new Date(node.reportedS * 1000).toISOString()}
                  >
                    {localTimestamp(node.reportedS, language)}
                  </time>
                </dd>
              </>
            )}
          </dl>
        </div>
      </Collapsible.Panel>
    </Collapsible.Root>
  );
}
