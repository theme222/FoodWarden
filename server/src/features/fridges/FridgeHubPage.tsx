import { ChevronRight, Plus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ReadingTime } from "@/components/reading-time";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { StatusAlert } from "@/components/status-alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TEMP_DANGER_C, VOC_DANGER } from "@/features/monitoring/kpi-selectors";
import { words } from "@/i18n/words";
import { FRIDGE_SENSOR_STALE_S } from "@/lib/node-contact";
import type { Fridge, Language } from "@/lib/types";
import { useNow } from "@/lib/use-now";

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
  const [error, setError] = useState(false);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || creating) return;
    setCreating(true);
    setError(false);
    try {
      const res = await fetch("/api/fridges", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
      if (!res.ok) throw new Error("Create failed");
      const created = (await res.json()) as { id: string };
      setName("");
      setOpenCreate(false);
      onCreated();
      void navigate("/fridges/" + encodeURIComponent(created.id));
    } catch {
      setError(true);
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="hub-heading">
        <h1>{t.home}</h1>
        <Button
          type="button"
          variant="primary"
          onClick={() => {
            setError(false);
            setOpenCreate(true);
          }}
        >
          <Plus size={19} aria-hidden="true" />
          {t.createFridge}
        </Button>
      </div>

      {fridges.length === 0 ? (
        <p className="empty-state">{t.emptyFridges}</p>
      ) : (
        <div className="hub-grid">
          {fridges.map((fridge) => {
            const temp = fridge.latest?.temperature ?? null;
            const voc = fridge.latest?.voc ?? null;
            const warm = temp !== null && temp > TEMP_DANGER_C;
            const spoil = voc !== null && voc >= VOC_DANGER;
            const statusText =
              fridge.lastSeenS > 0
                ? th
                  ? "เคยได้รับข้อมูล"
                  : "Previously reported"
                : th
                  ? "รอเชื่อมต่ออุปกรณ์"
                  : "Waiting for devices";
            return (
              <Link
                key={fridge.id}
                className="fcard"
                to={"/fridges/" + encodeURIComponent(fridge.id)}
              >
                <div className="fcard-top">
                  <div>
                    <h2>{fridge.name}</h2>
                    <p className="small">
                      {fridge.latest ? (
                        <>
                          {now - fridge.latest.timeS > FRIDGE_SENSOR_STALE_S &&
                            `${t.lastUpdated} · `}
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
                  <Badge variant="neutral" className="fcard-role small">
                    {fridge.role === "owner" ? t.ownerBadge : t.memberBadge}
                  </Badge>
                </div>
                <div className="fcard-stats">
                  <div className="stat">
                    <span className="k">{t.temperature}</span>
                    <span className={`v${warm ? "bad" : ""}`}>
                      {temp === null ? "—" : `${temp.toFixed(1)} °C`}
                    </span>
                  </div>
                  <div className="stat">
                    <span className="k">{t.voc}</span>
                    <span className={`v${spoil ? "warn" : ""}`}>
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
                  <div className="stat">
                    <span className="k">
                      {th ? "อาหารทั้งหมด" : "Food items"}
                    </span>
                    <span className="v">{fridge.inventoryCount ?? "—"}</span>
                  </div>
                  <div className="stat">
                    <span className="k">
                      {th ? "ใกล้หมดอายุ (3 วัน)" : "Expiring (3d)"}
                    </span>
                    <span
                      className={`v${fridge.expiringSoonCount ? "warn" : ""}`}
                    >
                      {fridge.expiringSoonCount ?? "—"}
                    </span>
                  </div>
                </div>
                <ChevronRight
                  className="fcard-chevron"
                  size={18}
                  aria-hidden="true"
                />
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
            className="add-form"
            onSubmit={(event) => void handleCreate(event)}
          >
            {error && <StatusAlert>{t.actionFailed}</StatusAlert>}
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
            <div className="form-actions">
              <Button
                variant="primary"
                size="lg"
                disabled={creating}
                type="submit"
              >
                {creating ? t.creating : t.createFridge}
              </Button>
              <Button
                type="button"
                size="lg"
                onClick={() => setOpenCreate(false)}
              >
                {t.cancel}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
