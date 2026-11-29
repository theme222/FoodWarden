import { words } from "@/i18n/words";
import type { Language } from "@/lib/types";
import { cn } from "@/lib/utils";
import type { DeviceHealthSummary, DeviceHealthTier } from "./device-health";

function tierColor(tier: DeviceHealthTier): string {
  if (tier === "ok") return "var(--fresh)";
  if (tier === "late") return "var(--soon)";
  if (tier === "off") return "var(--destructive)";
  return "#9aa68c";
}

function tierTextColor(tier: DeviceHealthTier): string {
  if (tier === "ok") return "var(--fresh-ink)";
  if (tier === "late") return "var(--soon-ink)";
  if (tier === "off") return "var(--bad-ink)";
  return "var(--muted-foreground)";
}

function chipDotClass(tier: DeviceHealthTier, selected: boolean): string {
  if (selected) {
    if (tier === "ok") return "bg-status-ok-bright ring-1 ring-white/75";
    if (tier === "late") return "bg-status-late-bright ring-1 ring-white/75";
    if (tier === "off") return "bg-status-off-bright ring-1 ring-white/75";
    return "bg-card/90 ring-1 ring-white/75";
  }
  if (tier === "ok") return "bg-fresh";
  if (tier === "late") return "bg-soon";
  if (tier === "off") return "bg-destructive";
  return "bg-muted-foreground/65";
}

export function tierBadge(tier: DeviceHealthTier, language: Language): string {
  const th = language === "th";
  if (tier === "ok") return th ? "ปกติ" : "OK";
  if (tier === "late") return th ? "ช้า" : "Slow";
  if (tier === "off") return th ? "ขาดการติดต่อ" : "No reply";
  return th ? "รอข้อมูล" : "Not seen";
}

export function FridgeSchematic({
  summary,
  selectedId,
  onSelect,
  language,
}: {
  summary: DeviceHealthSummary;
  selectedId: string | null;
  onSelect: (id: string) => void;
  language: Language;
}) {
  const t = words[language];
  const byId = new Map(summary.nodes.map((entry) => [entry.node.id, entry]));
  const c0 = byId.get("C0");
  const f0 = byId.get("F0");
  const d0 = byId.get("D0");

  return (
    <section
      className="mx-auto flex w-full max-w-lg flex-col items-center gap-3 rounded-xl border border-border/70 bg-muted/35 p-4"
      aria-label={words[language].devices}
    >
      <svg
        className="h-auto w-full max-w-[340px]"
        viewBox="0 0 350 245"
        role="img"
        aria-label={
          language === "th"
            ? "แผนผังอุปกรณ์ในตู้เย็น C0, F0 และ D0"
            : "Fridge hardware layout schematic for C0, F0, and D0"
        }
      >
        {/* Fridge body */}
        <rect
          x="110"
          y="40"
          width="114"
          height="186"
          rx="14"
          fill="var(--lime-soft)"
        />
        <line
          x1="110"
          y1="110"
          x2="224"
          y2="110"
          stroke="var(--background)"
          strokeWidth="4"
        />
        <rect x="208" y="64" width="6" height="28" rx="3" fill="var(--leaf)" />
        <rect x="208" y="130" width="6" height="40" rx="3" fill="var(--leaf)" />
        <rect x="124" y="226" width="14" height="8" rx="3" fill="var(--leaf)" />
        <rect x="196" y="226" width="14" height="8" rx="3" fill="var(--leaf)" />

        {/* C0 Camera Gateway on top */}
        <g aria-hidden="true">
          <rect
            x="146"
            y="16"
            width="42"
            height="24"
            rx="8"
            fill="var(--primary)"
          />
          <circle
            cx="167"
            cy="28"
            r="6.5"
            fill={tierColor(c0?.tier ?? "unknown")}
            stroke="var(--color-surface-contrast)"
            strokeOpacity="0.4"
            strokeWidth="1.25"
          />
          <line
            x1="146"
            y1="28"
            x2="98"
            y2="28"
            stroke="var(--border)"
            strokeDasharray="3 4"
            strokeWidth="2"
          />
          <text
            x="6"
            y="25"
            fontSize="13.5"
            fontWeight="700"
            fill="var(--foreground)"
          >
            {t.schematicCamera}
          </text>
          <text
            x="6"
            y="42"
            fontSize="12.5"
            fontWeight="600"
            fill={tierTextColor(c0?.tier ?? "unknown")}
          >
            {tierBadge(c0?.tier ?? "unknown", language)}
          </text>
        </g>

        {/* F0 Sensor inside compartment */}
        <g aria-hidden="true">
          <rect
            x="128"
            y="142"
            width="40"
            height="26"
            rx="8"
            fill="var(--card)"
          />
          <circle
            cx="148"
            cy="155"
            r="6"
            fill={tierColor(f0?.tier ?? "unknown")}
            stroke="var(--foreground)"
            strokeOpacity="0.22"
            strokeWidth="1.25"
          />
          <line
            x1="128"
            y1="155"
            x2="98"
            y2="155"
            stroke="var(--border)"
            strokeDasharray="3 4"
            strokeWidth="2"
          />
          <text
            x="6"
            y="151"
            fontSize="13.5"
            fontWeight="700"
            fill="var(--foreground)"
          >
            {t.schematicSensor}
          </text>
          <text
            x="6"
            y="168"
            fontSize="12.5"
            fontWeight="600"
            fill={tierTextColor(f0?.tier ?? "unknown")}
          >
            {tierBadge(f0?.tier ?? "unknown", language)}
          </text>
        </g>

        {/* D0 Door closer arm on right */}
        <g aria-hidden="true">
          <rect
            x="224"
            y="86"
            width="22"
            height="30"
            rx="7"
            fill="var(--primary)"
          />
          <circle
            cx="235"
            cy="101"
            r="6"
            fill={tierColor(d0?.tier ?? "unknown")}
            stroke="var(--color-surface-contrast)"
            strokeOpacity="0.4"
            strokeWidth="1.25"
          />
          <line
            x1="246"
            y1="101"
            x2="258"
            y2="101"
            stroke="var(--border)"
            strokeDasharray="3 4"
            strokeWidth="2"
          />
          <text
            x="262"
            y="97"
            fontSize="13.5"
            fontWeight="700"
            fill="var(--foreground)"
          >
            {t.schematicDoor}
          </text>
          <text
            x="262"
            y="114"
            fontSize="12.5"
            fontWeight="600"
            fill={tierTextColor(d0?.tier ?? "unknown")}
          >
            {tierBadge(d0?.tier ?? "unknown", language)}
          </text>
        </g>
      </svg>

      <div className="flex flex-wrap items-center justify-center gap-2">
        {summary.nodes.map(({ node, tier }) => {
          const selected = selectedId === node.id;
          return (
            <button
              key={node.id}
              type="button"
              className={cn(
                "inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm font-semibold transition-colors max-md:min-h-11",
                selected
                  ? "border-primary bg-primary text-primary-foreground shadow-xs"
                  : "border-border bg-card text-foreground hover:bg-muted/60",
              )}
              aria-pressed={selected}
              onClick={() => onSelect(node.id)}
            >
              <span
                className={cn(
                  "size-2.5 shrink-0 rounded-full",
                  chipDotClass(tier, selected),
                )}
                aria-hidden="true"
              />
              {node.id} · {tierBadge(tier, language)}
            </button>
          );
        })}
      </div>
    </section>
  );
}
