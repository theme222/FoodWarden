import { useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { StatusAlert } from "@/components/status-alert";
import { words } from "@/i18n/words";
import { expiryLabel } from "@/lib/format";
import type { Language } from "@/lib/types";
import { AddFoodCategoryField, AddFoodPhotoField } from "./AddFoodFields";
import { addDaysBangkok, prepareJpeg } from "./food-helpers";
import { inventoryEndpoint } from "./restore-food";

export function AddFood({
  fridgeId,
  language,
  onAdded,
}: {
  fridgeId: string;
  language: Language;
  onAdded: () => void;
}) {
  const th = language === "th";
  const t = words[language];
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [expiry, setExpiry] = useState(() => addDaysBangkok(7));
  const [category, setCategory] = useState("Other");
  const [photo, setPhoto] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [error, setError] = useState<
    "name" | "expiry" | "photo" | "save" | null
  >(null);
  const [saving, setSaving] = useState(false);
  const attempt = useRef<{ payload: string; id: string } | null>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const expiryInputRef = useRef<HTMLInputElement>(null);

  function focusInvalidField(input: HTMLInputElement | null) {
    if (!input) return;
    input.focus({ preventScroll: true });
    input.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  async function selectPhoto(file: File | undefined) {
    if (!file) return;
    setPhotoBusy(true);
    setError(null);
    try {
      setPhoto(await prepareJpeg(file));
    } catch {
      setError("photo");
    } finally {
      setPhotoBusy(false);
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || photoBusy) return;
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("name");
      focusInvalidField(nameInputRef.current);
      return;
    }
    if (!expiry) {
      setError("expiry");
      focusInvalidField(expiryInputRef.current);
      return;
    }
    const payload = {
      name: trimmedName,
      estimated_expiry_date: expiry,
      category,
      jpeg_base64: photo,
    };
    const key = JSON.stringify(payload);
    if (attempt.current?.payload !== key) {
      attempt.current = { payload: key, id: crypto.randomUUID() };
    }
    const itemId = attempt.current.id;
    setSaving(true);
    setError(null);
    try {
      const response = await fetch(inventoryEndpoint(fridgeId), {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ item_id: itemId, ...payload }),
      });
      if (!response.ok) throw new Error("Save failed");
      onAdded();
      toast.success(t.saved);
      void navigate("/fridges/" + encodeURIComponent(fridgeId), {
        replace: true,
      });
    } catch {
      setError("save");
      setSaving(false);
    }
  }

  const presets = [
    [3, th ? "อีก 3 วัน" : "In 3 days"],
    [7, th ? "อีก 7 วัน" : "In 7 days"],
    [14, th ? "อีก 14 วัน" : "In 14 days"],
    [30, th ? "อีก 30 วัน" : "In 30 days"],
  ] as const;

  return (
    <section className="food-detail panel">
      <div className="page-head">
        <div className="page-head-copy">
          <h1>{t.addFood}</h1>
          <p className="sub">
            {th
              ? "วันหมดอายุเริ่มต้นเป็นค่าประมาณ ปรับตามฉลากได้"
              : "The default expiry is an estimate. Check the label and adjust it if needed."}
          </p>
        </div>
      </div>

      <form
        className="add-form"
        noValidate
        onSubmit={(event) => void save(event)}
      >
        <fieldset disabled={saving}>
          <label>
            {t.name}
            <input
              ref={nameInputRef}
              name="name"
              value={name}
              onChange={(e) => {
                const next = e.target.value;
                setName(next);
                if (error === "name" && next.trim()) setError(null);
              }}
              required
              aria-invalid={error === "name"}
              aria-describedby={
                error === "name" ? "food-name-error" : undefined
              }
              maxLength={100}
              autoComplete="off"
              placeholder={th ? "เช่น นมสด, ไข่ไก่" : "e.g. Milk, Eggs"}
            />
          </label>
          {error === "name" && (
            <div id="food-name-error">
              <StatusAlert>
                {th ? "กรุณากรอกชื่ออาหาร" : "Please enter a food name."}
              </StatusAlert>
            </div>
          )}

          <label>
            {t.expiry}
            <input
              ref={expiryInputRef}
              name="expiry"
              type="date"
              value={expiry}
              onChange={(e) => {
                const next = e.target.value;
                setExpiry(next);
                if (error === "expiry" && next) setError(null);
              }}
              required
              aria-invalid={error === "expiry"}
              aria-describedby={
                error === "expiry"
                  ? "food-expiry-error expiry-help"
                  : "expiry-help"
              }
            />
          </label>
          {error === "expiry" && (
            <div id="food-expiry-error">
              <StatusAlert>
                {th ? "กรุณาเลือกวันหมดอายุ" : "Please choose an expiry date."}
              </StatusAlert>
            </div>
          )}
          <fieldset className="quick">
            <legend className="small">
              {th ? "วันหมดอายุนับจากวันนี้" : "Expiry from today"}
            </legend>
            {presets.map(([days, label]) => (
              <button
                key={days}
                type="button"
                className="chip min-h-11"
                aria-pressed={expiry === addDaysBangkok(days)}
                onClick={() => setExpiry(addDaysBangkok(days))}
              >
                {label}
              </button>
            ))}
          </fieldset>
          <p className="small" id="expiry-help">
            {expiry
              ? th
                ? `ตรงกับ ${expiryLabel(expiry, "th")} · ${t.expiryHelp}`
                : `${expiryLabel(expiry, "en")} · ${t.expiryHelp}`
              : t.expiryHelp}
          </p>

          <AddFoodCategoryField
            category={category}
            language={language}
            onChange={setCategory}
          />

          <AddFoodPhotoField
            photo={photo}
            photoBusy={photoBusy}
            language={language}
            onSelect={(file) => void selectPhoto(file)}
            onClear={() => setPhoto(null)}
          />
        </fieldset>

        {photoBusy && <output className="small">{t.loading}</output>}
        {(error === "photo" || error === "save") && (
          <StatusAlert
            action={
              error === "photo" ? (
                <button
                  type="button"
                  className="btn sm"
                  onClick={() => {
                    setPhoto(null);
                    setError(null);
                  }}
                >
                  {th ? "ดำเนินการต่อโดยไม่มีรูป" : "Continue without photo"}
                </button>
              ) : undefined
            }
          >
            {error === "photo" ? t.fileError : t.saveError}
          </StatusAlert>
        )}

        <div className="form-actions">
          <button
            className="primary big"
            disabled={saving || photoBusy}
            type="submit"
          >
            {saving ? t.saving : t.save}
          </button>
          <Link
            className="btn big"
            to={"/fridges/" + encodeURIComponent(fridgeId)}
          >
            {t.cancel}
          </Link>
        </div>
      </form>
    </section>
  );
}
