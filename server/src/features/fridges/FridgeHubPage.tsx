import { ChevronRight, Plus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ReadingTime } from "@/components/reading-time";
import { StatusAlert } from "@/components/status-alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TEMP_DANGER_C, VOC_DANGER } from "@/features/monitoring/kpi-selectors";
import { words } from "@/i18n/words";
import { apiErrorMessage, readApiError } from "@/lib/api";
import { FRIDGE_SENSOR_STALE_S } from "@/lib/node-contact";
import type { Fridge, Language } from "@/lib/types";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";

export function FridgeHub({
  fridges,
  language,
  onCreated,
}: {
  fridges: Fridge[];
  language: Language;
  onCreated: () => void;
}) {
  const th = language === "th";
  const now = useNow();
  const t = words[language];
  const navigate = useNavigate();
  const [openCreate, setOpenCreate] = useState(false);
  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || creating) return;
    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/fridges", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
      if (!res.ok) throw await readApiError(res);
      const created = (await res.json()) as { id: string };
      setName("");
      setOpenCreate(false);
      onCreated();
      void navigate("/fridges/" + encodeURIComponent(created.id));
    } catch (err) {
      setError(apiErrorMessage(err, language));
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1>{t.home}</h1>
        <Button
          type="button"
          variant="primary"
          onClick={() => {
            setError(null);
            setOpenCreate(true);
          }}
        >
          <Plus className="size-4" aria-hidden="true" />
          {t.createFridge}
        </Button>
      </div>

      {fridges.length === 0 ? (
        <Card className="items-center py-10 text-center text-muted-foreground">
          <p>{t.emptyFridges}</p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {fridges.map((fridge) => {
            const temp = fridge.latest?.temperature ?? null;
            const voc = fridge.latest?.voc ?? null;
            const warm = temp !== null && temp > TEMP_DANGER_C;
            const spoil = voc !== null && voc >= VOC_DANGER;
            const waitingForDevices = !fridge.latest && fridge.lastSeenS === 0;
            const statusText = waitingForDevices
              ? th
                ? "รอเชื่อมต่ออุปกรณ์"
                : "Waiting for devices"
              : th
                ? "เคยได้รับข้อมูล"
                : "Previously reported";

            return (
              <Link
                key={fridge.id}
                className="group block h-full rounded-xl no-underline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ring"
                to={"/fridges/" + encodeURIComponent(fridge.id)}
              >
                <Card className="h-full gap-4 p-4 transition-colors hover:border-leaf/40 sm:p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <h2 className="truncate text-lg leading-snug font-bold text-foreground">
                        {fridge.name}
                      </h2>
                      <p className="flex min-h-5 flex-wrap items-center gap-x-1 text-xs text-muted-foreground">
                        {fridge.latest ? (
                          <>
                            {now - fridge.latest.timeS >
                              FRIDGE_SENSOR_STALE_S && `${t.lastUpdated} · `}
                            <ReadingTime
                              timeS={fridge.latest.timeS}
                              now={now}
                              language={language}
                            />
                          </>
                        ) : (
                          statusText
                        )}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <Badge variant="neutral">
                        {fridge.role === "owner" ? t.ownerBadge : t.memberBadge}
                      </Badge>
                      <ChevronRight
                        className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground"
                        aria-hidden="true"
                      />
                    </div>
                  </div>

                  {waitingForDevices ? (
                    <div className="mt-auto flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed border-border bg-secondary/60 px-3.5 py-3 text-sm text-muted-foreground">
                      <span>{statusText}</span>
                      <div className="flex items-center gap-2">
                        {(fridge.inventoryCount ?? 0) > 0 && (
                          <Badge variant="secondary" className="tabular-nums">
                            {fridge.inventoryCount} {th ? "รายการ" : "items"}
                          </Badge>
                        )}
                        <span className="text-xs font-medium text-leaf">
                          {th ? "แตะเพื่อตั้งค่า" : "Open to set up"}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-auto grid grid-cols-2 gap-2.5">
                      <div className="flex min-w-0 flex-col gap-0.5 rounded-lg bg-secondary/70 px-3 py-2.5">
                        <span className="text-xs font-medium text-muted-foreground">
                          {t.temperature}
                        </span>
                        <span
                          className={cn(
                            "text-[0.95rem] leading-snug font-semibold break-words tabular-nums sm:text-base",
                            warm ? "text-bad-ink" : "text-foreground",
                          )}
                        >
                          {temp === null ? "—" : `${temp.toFixed(1)} °C`}
                        </span>
                      </div>
                      <div className="flex min-w-0 flex-col gap-0.5 rounded-lg bg-secondary/70 px-3 py-2.5">
                        <span className="text-xs font-medium text-muted-foreground">
                          {t.voc}
                        </span>
                        <span
                          className={cn(
                            "text-[0.95rem] leading-snug font-semibold break-words tabular-nums sm:text-base",
                            spoil ? "text-soon-ink" : "text-foreground",
                          )}
                        >
                          {voc === null
                            ? "—"
                            : spoil
                              ? th
                                ? `ผิดปกติ (${Math.round(voc)})`
                                : `High (${Math.round(voc)})`
                              : th
                                ? "ปกติ"
                                : "Smells fine"}
                        </span>
                      </div>
                      <div className="flex min-w-0 flex-col gap-0.5 rounded-lg bg-secondary/70 px-3 py-2.5">
                        <span className="text-xs font-medium text-muted-foreground">
                          {th ? "อาหารทั้งหมด" : "Food items"}
                        </span>
                        <span className="text-[0.95rem] leading-snug font-semibold break-words text-foreground tabular-nums sm:text-base">
                          {fridge.inventoryCount ?? "—"}
                        </span>
                      </div>
                      <div className="flex min-w-0 flex-col gap-0.5 rounded-lg bg-secondary/70 px-3 py-2.5">
                        <span className="text-xs font-medium text-muted-foreground">
                          {th ? "ใกล้หมดอายุ (3 วัน)" : "Expiring (3d)"}
                        </span>
                        <span
                          className={cn(
                            "text-[0.95rem] leading-snug font-semibold break-words tabular-nums sm:text-base",
                            fridge.expiringSoonCount
                              ? "text-soon-ink"
                              : "text-foreground",
                          )}
                        >
                          {fridge.expiringSoonCount ?? "—"}
                        </span>
                      </div>
                    </div>
                  )}
                </Card>
              </Link>
            );
          })}
        </div>
      )}

      <Dialog open={openCreate} onOpenChange={setOpenCreate}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t.createFridge}</DialogTitle>
          </DialogHeader>
          <form
            className="grid gap-4"
            onSubmit={(event) => void handleCreate(event)}
          >
            {error && <StatusAlert>{error}</StatusAlert>}
            <fieldset disabled={creating} className="grid gap-2">
              <Label htmlFor="hub-fridge-name">{t.fridgeName}</Label>
              <Input
                id="hub-fridge-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder={t.fridgeNamePlaceholder}
                maxLength={80}
                required
              />
            </fieldset>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpenCreate(false)}
              >
                {t.cancel}
              </Button>
              <Button variant="primary" disabled={creating} type="submit">
                {creating ? t.creating : t.createFridge}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
