import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function TelemetryMetricControl({
  id,
  label,
  unit,
  value,
  min,
  max,
  step,
  sliderFallback,
  alert,
  alertLabel,
  okLabel,
  th,
  onChange,
}: {
  id: string;
  label: string;
  unit: string;
  value: string;
  min: number;
  max: number;
  step: number;
  sliderFallback: number;
  alert: boolean;
  alertLabel: string;
  okLabel: string;
  th: boolean;
  onChange: (next: string) => void;
}) {
  const isNull = value.trim() === "";
  const numeric = Number(value);
  const clamped = Number.isFinite(numeric)
    ? Math.min(max, Math.max(min, numeric))
    : sliderFallback;
  const sliderVal = Math.round(clamped / step) * step;

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-border/80 bg-card p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label htmlFor={id} className="text-sm font-semibold text-foreground">
          {label} ({unit})
        </Label>
        <Badge variant={isNull ? "neutral" : alert ? "destructive" : "fresh"}>
          {isNull ? (th ? "null (หลุด)" : "null") : alert ? alertLabel : okLabel}
        </Badge>
      </div>
      <div className="flex flex-wrap items-center gap-2.5 sm:flex-nowrap">
        <input
          type="range"
          aria-label={label}
          min={min}
          max={max}
          step={step}
          value={sliderVal}
          onChange={(event) => onChange(event.target.value)}
          className="h-2 min-w-32 flex-1 cursor-pointer accent-primary"
        />
        <Input
          id={id}
          type="number"
          step="any"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="null"
          className="w-24 shrink-0 tabular-nums"
        />
        <Button
          type="button"
          variant={isNull ? "primary" : "outline"}
          size="sm"
          onClick={() => onChange(isNull ? String(sliderFallback) : "")}
        >
          {isNull ? (th ? "เปิดค่า" : "Restore") : "null"}
        </Button>
      </div>
    </div>
  );
}
