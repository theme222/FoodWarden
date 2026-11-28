import { Clock } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { StatusAlert } from "@/components/status-alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { lineAction, useLineStatus } from "@/features/line/line-data";
import { words } from "@/i18n/words";
import type { Language } from "@/lib/types";

const copy = {
  th: {
    notifications: "การแจ้งเตือนของฉัน",
    morning: "สรุปตอนเช้า",
    morningEnabled: "ส่งสรุปให้ฉันทุกเช้า",
    time: "เวลา (ประเทศไทย)",
    timeFormatHelp: "รูปแบบ 24 ชม. (เช่น 07:30)",
    morningHelp:
      "รวมอาหารใกล้หมดอายุ ของโปรด และสถานะจากทุกตู้ที่คุณเป็นสมาชิก หากไม่มีเรื่องให้รายงานจะไม่ส่ง",
    instant: "แจ้งทันทีเมื่อ",
    obstruct: "ประตูมีสิ่งกีดขวางหรืออุปกรณ์ผิดปกติ",
    warm: "ตู้เย็นร้อนเกินไป",
    spoil: "ค่า VOC สูง อาหารอาจเริ่มเสีย",
    saving: "กำลังบันทึก…",
    save: "บันทึกการแจ้งเตือน",
    saved: "บันทึกการแจ้งเตือนแล้ว",
    saveError: "บันทึกไม่ได้ กรุณาลองใหม่",
  },
  en: {
    notifications: "My notifications",
    morning: "Morning summary",
    morningEnabled: "Send me a morning summary",
    time: "Time (Asia/Bangkok)",
    timeFormatHelp: "24-hour format (e.g. 07:30)",
    morningHelp:
      "Includes expiring food, favorites and activity from your fridges. Days with nothing to report are skipped.",
    instant: "Tell me right away when",
    obstruct: "Door obstruction or a device fault",
    warm: "The fridge gets too warm",
    spoil: "High VOC suggests possible spoilage",
    saving: "Saving…",
    save: "Save preferences",
    saved: "Notification preferences saved",
    saveError: "Could not save preferences",
  },
};

type Preferences = {
  morning_enabled: boolean;
  morning_time: string;
  inst_obstruct: boolean;
  inst_warm: boolean;
  inst_spoil: boolean;
};

function useNotificationPreferences(language: Language) {
  const profile = useLineStatus("/api/me/line");
  const [draft, setDraft] = useState<Preferences | null>(null);
  const [busy, setBusy] = useState(false);
  const t = copy[language];
  const value: Preferences = draft ?? {
    morning_enabled: profile.data?.morning_enabled ?? true,
    morning_time: profile.data?.morning_time ?? "07:30",
    inst_obstruct: profile.data?.inst_obstruct ?? true,
    inst_warm: profile.data?.inst_warm ?? true,
    inst_spoil: profile.data?.inst_spoil ?? true,
  };

  function change<K extends keyof Preferences>(key: K, next: Preferences[K]) {
    setDraft({ ...value, [key]: next });
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      await lineAction("/api/me/line", "PATCH", value);
      await profile.mutate();
      setDraft(null);
      toast.success(t.saved);
    } catch {
      toast.error(t.saveError);
    } finally {
      setBusy(false);
    }
  }

  return { profile, value, busy, change, save };
}

export function NotificationPreferences({ language }: { language: Language }) {
  const { profile, value, busy, change, save } =
    useNotificationPreferences(language);
  const formId = useId();
  const th = language === "th";
  const t = copy[language];
  const alerts = [
    ["inst_obstruct", t.obstruct],
    ["inst_warm", t.warm],
    ["inst_spoil", t.spoil],
  ] as const;

  if (profile.error) {
    return (
      <Card className="flex flex-col gap-3 p-4 sm:p-5">
        <h2 className="m-0 flex items-center gap-2 text-base font-bold text-foreground">
          <Clock
            size={19}
            className="text-muted-foreground"
            aria-hidden="true"
          />{" "}
          {t.notifications}
        </h2>
        <StatusAlert
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void profile.mutate()}
            >
              {th ? "ลองใหม่" : "Retry"}
            </Button>
          }
        >
          {th
            ? "โหลดการตั้งค่าการแจ้งเตือนไม่ได้"
            : "Could not load notification preferences."}
        </StatusAlert>
      </Card>
    );
  }

  if (!profile.data) {
    return (
      <Card className="flex flex-col gap-3 p-4 sm:p-5">
        <h2 className="m-0 flex items-center gap-2 text-base font-bold text-foreground">
          <Clock
            size={19}
            className="text-muted-foreground"
            aria-hidden="true"
          />{" "}
          {t.notifications}
        </h2>
        <output className="sr-only">{words[language].loading}</output>
        <div className="grid gap-3">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-10 w-40" />
        </div>
      </Card>
    );
  }

  const morningCheckboxId = `${formId}-morning-enabled`;
  const morningTimeId = `${formId}-morning-time`;

  return (
    <Card className="p-4 sm:p-5">
      <form
        onSubmit={(event) => void save(event)}
        className="flex flex-col gap-4"
      >
        <h2 className="m-0 flex items-center gap-2 text-base font-bold text-foreground">
          <Clock
            size={19}
            className="text-muted-foreground"
            aria-hidden="true"
          />{" "}
          {t.notifications}
        </h2>
        <fieldset
          disabled={busy}
          className="m-0 flex min-w-0 flex-col gap-4 border-0 p-0"
        >
          <div className="flex flex-col gap-3 rounded-xl border border-border/80 bg-muted/35 p-4">
            <h3 className="m-0 text-sm font-bold text-foreground">
              {t.morning}
            </h3>
            <label
              htmlFor={morningCheckboxId}
              className="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-card/80"
            >
              <span>{t.morningEnabled}</span>
              <Checkbox
                id={morningCheckboxId}
                aria-label={t.morningEnabled}
                checked={value.morning_enabled}
                disabled={busy}
                onCheckedChange={(next) =>
                  change("morning_enabled", Boolean(next))
                }
              />
            </label>
            <div className="flex flex-col gap-1.5 px-2">
              <Label htmlFor={morningTimeId}>{t.time}</Label>
              <div className="flex flex-wrap items-center gap-2.5">
                <Input
                  id={morningTimeId}
                  type="text"
                  inputMode="numeric"
                  pattern="(?:[01][0-9]|2[0-3]):[0-5][0-9]"
                  placeholder="07:30"
                  maxLength={5}
                  className="w-28 font-mono tabular-nums"
                  value={value.morning_time}
                  disabled={busy || !value.morning_enabled}
                  onChange={(e) => change("morning_time", e.target.value)}
                  required
                />
                <span className="text-xs text-muted-foreground">
                  {t.timeFormatHelp}
                </span>
              </div>
            </div>
            <p className="m-0 px-2 text-xs leading-relaxed text-muted-foreground">
              {t.morningHelp}
            </p>
          </div>

          <div className="flex flex-col gap-2 rounded-xl border border-border/80 bg-muted/35 p-4">
            <h3 className="m-0 mb-1 text-sm font-bold text-foreground">
              {t.instant}
            </h3>
            <div className="flex flex-col divide-y divide-border/70">
              {alerts.map(([key, label]) => {
                const checkboxId = `${formId}-${key}`;
                return (
                  <label
                    htmlFor={checkboxId}
                    key={key}
                    className="flex min-h-11 cursor-pointer items-center justify-between gap-3 px-2 py-2 text-sm text-foreground transition-colors hover:bg-card/70"
                  >
                    <span className="min-w-0 leading-snug">{label}</span>
                    <Checkbox
                      id={checkboxId}
                      aria-label={label}
                      checked={value[key]}
                      disabled={busy}
                      onCheckedChange={(next) => change(key, Boolean(next))}
                    />
                  </label>
                );
              })}
            </div>
          </div>

          <div>
            <Button
              type="submit"
              variant="primary"
              className="w-fit"
              disabled={busy}
            >
              {busy ? t.saving : t.save}
            </Button>
          </div>
        </fieldset>
      </form>
    </Card>
  );
}
