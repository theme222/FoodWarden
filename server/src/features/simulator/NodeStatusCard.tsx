import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { NodeStatusMode } from "./simulator-helpers";

export function NodeStatusCard({
  idPrefix,
  title,
  id,
  mode,
  offset,
  midMode,
  midLabel,
  th,
  onIdChange,
  onModeChange,
  onOffsetChange,
}: {
  idPrefix: string;
  title: string;
  id: string;
  mode: NodeStatusMode;
  offset: string;
  midMode: "5m_ago" | "10m_ago";
  midLabel: string;
  th: boolean;
  onIdChange: (value: string) => void;
  onModeChange: (value: NodeStatusMode) => void;
  onOffsetChange: (value: string) => void;
}) {
  const options: Array<{ value: NodeStatusMode; label: string }> = [
    { value: "now", label: th ? "ตอนนี้" : "Now" },
    { value: midMode, label: midLabel },
    { value: "2h_ago", label: th ? "ขาดติดต่อ (-2 ชม.)" : "Stale (-2h)" },
    { value: "null", label: th ? "ไม่พบ (null)" : "Missing (null)" },
    { value: "custom", label: th ? "กำหนดเอง" : "Custom" },
  ];
  const isFault = mode === "2h_ago" || mode === "null";
  return (
    <div className="flex flex-col gap-2.5 rounded-xl border border-border/80 bg-card p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Label
            htmlFor={`${idPrefix}-id`}
            className="font-bold text-foreground"
          >
            {title}
          </Label>
          <Input
            id={`${idPrefix}-id`}
            value={id}
            onChange={(e) => onIdChange(e.target.value)}
            required
            maxLength={128}
            className="h-8 w-20 font-mono text-xs"
          />
        </div>
        <Badge variant={isFault ? "destructive" : "fresh"}>
          {isFault
            ? mode === "null"
              ? th
                ? "ไม่พบ"
                : "Missing"
              : th
                ? "ขาดการติดต่อ"
                : "Stale"
            : th
              ? "ออนไลน์"
              : "Online"}
        </Badge>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {options.map((opt) => (
          <Button
            key={opt.value}
            type="button"
            size="sm"
            variant={mode === opt.value ? "primary" : "outline"}
            aria-pressed={mode === opt.value}
            onClick={() => onModeChange(opt.value)}
          >
            {opt.label}
          </Button>
        ))}
      </div>
      {mode === "custom" && (
        <div className="flex items-center gap-2">
          <Label htmlFor={`${idPrefix}-offset`} className="shrink-0 text-xs">
            offset (sec)
          </Label>
          <Input
            id={`${idPrefix}-offset`}
            type="number"
            step="1"
            value={offset}
            onChange={(e) => onOffsetChange(e.target.value)}
            className="w-32 tabular-nums"
          />
        </div>
      )}
    </div>
  );
}
