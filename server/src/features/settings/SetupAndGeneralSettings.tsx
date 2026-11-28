import { CheckCircle2, Circle, Trash2 } from "lucide-react";
import { useId } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { computeSetupProgress } from "./setup-progress";
import type { SettingsView } from "./useSettings";

export function FamilySetupGuide({ view }: { view: SettingsView }) {
  const { language, lineLinked, settings, hasDevices } = view;
  const th = language === "th";
  const progress = computeSetupProgress({
    lineLinked,
    hasDevices,
    memberCount: settings.members.length,
    hasGeminiKey: settings.hasGeminiApiKey,
  });

  const stepList = [
    {
      done: progress.steps.fridgeCreated,
      label: th ? "สร้างตู้เย็นแล้ว" : "Fridge created",
    },
    {
      done: progress.steps.lineLinked,
      label: th ? "เชื่อม LINE ของครอบครัว" : "Connect family LINE",
    },
    {
      done: progress.steps.hasDevices,
      label: th
        ? "เชื่อม Gateway ด้วยโทเคนและรับข้อมูลจริง"
        : "Connect gateway with token & verify device heartbeat",
    },
    {
      done: progress.steps.hasFamilyOrKey,
      label: th
        ? "เชิญคนในครอบครัว หรือใส่ Gemini API key"
        : "Invite family members or add Gemini API key",
    },
  ];

  return (
    <Card className="flex flex-col gap-3 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2 className="m-0 text-base font-bold text-foreground">
            {th ? "เตรียมตู้เย็นให้ครอบครัวใช้งาน" : "Set up your family fridge"}
          </h2>
          <p className="m-0 text-sm text-muted-foreground">
            {th
              ? `คืบหน้าแล้ว ${progress.completed} จาก ${progress.total} ขั้นตอน`
              : `${progress.completed} of ${progress.total} setup steps complete`}
          </p>
        </div>
        <Badge variant="lime" className="tabular-nums">
          {progress.percent}%
        </Badge>
      </div>
      <div
        className="h-2 overflow-hidden rounded-full bg-muted"
        aria-hidden="true"
      >
        <div
          className="h-full rounded-full bg-fresh transition-[width] duration-200"
          style={{ width: `${progress.percent}%` }}
        />
      </div>
      <ul className="m-0 grid list-none gap-2 p-0">
        {stepList.map((step) => (
          <li
            key={step.label}
            className={cn(
              "flex items-center gap-2.5 rounded-lg border px-3 py-2.5 text-sm",
              step.done
                ? "border-fresh-border bg-fresh-surface font-semibold text-fresh-ink"
                : "border-border/70 bg-muted/35 text-muted-foreground",
            )}
          >
            {step.done ? (
              <CheckCircle2 size={18} className="shrink-0" aria-hidden="true" />
            ) : (
              <Circle size={18} className="shrink-0" aria-hidden="true" />
            )}
            <span className="min-w-0 wrap-break-word">{step.label}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function GeneralSettings({ view }: { view: SettingsView }) {
  const { t, busy, name, setName, saveGeneral } = view;
  const th = view.language === "th";
  const inputId = useId();
  return (
    <Card
      className="flex flex-col gap-3 p-4 sm:p-5"
      aria-labelledby="general-title"
    >
      <h2
        id="general-title"
        className="m-0 text-base font-bold text-foreground"
      >
        {th ? "ข้อมูลตู้เย็น" : "Fridge details"}
      </h2>
      <form
        className="flex flex-col gap-3 sm:flex-row sm:items-end"
        onSubmit={(event) => void saveGeneral(event)}
      >
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <Label htmlFor={inputId}>{t.fridgeName}</Label>
          <Input
            id={inputId}
            value={name}
            disabled={busy}
            onChange={(event) => setName(event.target.value)}
            required
            maxLength={80}
          />
        </div>
        <Button type="submit" variant="primary" disabled={busy}>
          {busy ? t.saving : t.save}
        </Button>
      </form>
    </Card>
  );
}

export function DangerZone({ view }: { view: SettingsView }) {
  const { t, busy, removeFridge, language } = view;
  return (
    <Card
      className="flex flex-col gap-3 border-bad-border bg-bad-surface/35 p-4 sm:p-5"
      aria-labelledby="danger-title"
    >
      <h2 id="danger-title" className="m-0 text-base font-bold text-bad-ink">
        {t.dangerZone}
      </h2>
      <p className="m-0 text-sm leading-relaxed text-muted-foreground">
        {language === "th"
          ? "การลบตู้เย็นจะลบข้อมูลอาหาร ค่าเซนเซอร์ และรูปภาพทั้งหมดอย่างถาวร"
          : "Deleting this fridge permanently removes all food items, telemetry, and photos."}
      </p>
      <div>
        <Button
          type="button"
          variant="destructive"
          className="w-fit"
          disabled={busy}
          onClick={() => void removeFridge()}
        >
          <Trash2 size={16} aria-hidden="true" />
          {t.deleteFridge}
        </Button>
      </div>
    </Card>
  );
}
