import {
  ArrowLeft,
  Camera,
  Image as ImageIcon,
  Pencil,
  Trash2,
} from "lucide-react";
import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useConfirm } from "./components/confirmation";
import { StatusAlert } from "./components/status-alert";
import { Badge } from "./components/ui/badge";
import { useNow } from "./data";
import { inventoryEndpoint, restoreRemovedFood } from "./lib/restore-food";
import { expiryLabel, foodGroups, localTimestamp } from "./model";
import type { Food, Language } from "./model";
import { foodStatus, relativeExpiryText } from "./state/dashboard-machine";
import { categories, categoryLabel, foodName, words } from "./words";

const CAT_EMOJIS: Record<string, string> = {
  Dairy: "🥛",
  Produce: "🥬",
  Meat: "🥩",
  Seafood: "🦐",
  Beverage: "🧃",
  Condiments: "🧂",
  Leftovers: "🍱",
  Bakery: "🍞",
  Snacks: "🍪",
  Other: "📦",
};

function route(fridgeId: string, itemId?: string) {
  return (
    "/fridges/" +
    encodeURIComponent(fridgeId) +
    "/food" +
    (itemId ? "/" + encodeURIComponent(itemId) : "")
  );
}

function addDaysBangkok(days: number): string {
  return new Date(Date.now() + days * 86_400_000 + 7 * 3600_000)
    .toISOString()
    .slice(0, 10);
}

function FoodPhoto({
  fridgeId,
  food,
  language,
}: {
  fridgeId: string;
  food: Food;
  language: Language;
}) {
  const [failed, setFailed] = useState(false);
  const t = words[language];
  const emoji = CAT_EMOJIS[food.category] ?? "📦";

  if (!food.hasPhoto || failed) {
    return (
      <div className="d-photo">
        <div className="flex flex-col items-center gap-2 text-center">
          <span
            className="grid size-16 place-items-center rounded-full bg-card text-3xl shadow-xs"
            aria-hidden="true"
          >
            {emoji}
          </span>
          <p className="sub">{t.noPhoto}</p>
        </div>
      </div>
    );
  }
  return (
    <div className="d-photo">
      <img
        className="food-photo"
        src={
          inventoryEndpoint(fridgeId) +
          "/" +
          encodeURIComponent(food.id) +
          "/photo"
        }
        alt={foodName(food, language)}
        width={800}
        height={600}
        decoding="async"
        fetchPriority="high"
        onError={() => setFailed(true)}
      />
    </div>
  );
}

function FoodMatchingCopies({
  group,
  currentFoodId,
  fridgeId,
  language,
}: {
  group: Food[];
  currentFoodId: string;
  fridgeId: string;
  language: Language;
}) {
  if (group.length <= 1) return null;
  const th = language === "th";
  const t = words[language];
  const cameraLabel = th ? "กล้อง C0" : "Camera C0";
  const manualLabel = th ? "เพิ่มเอง" : "Manual";

  return (
    <div className="subblock">
      <p className="small">{t.matching}</p>
      <ul className="copies">
        {group.map((item, index) => {
          const sourceText =
            item.checkInSource === "CAMERA" ? cameraLabel : manualLabel;
          return (
            <li key={item.id}>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  className={
                    item.id === currentFoodId ? "primary sm" : "btn sm"
                  }
                  to={route(fridgeId, item.id)}
                  aria-current={item.id === currentFoodId ? "page" : undefined}
                >
                  {t.itemNumber} {index + 1}
                </Link>
                {item.checkInSource && (
                  <Badge variant="neutral">{sourceText}</Badge>
                )}
                {typeof item.confidence === "number" && (
                  <span className="small num">
                    {Math.round(item.confidence * 100)}%
                  </span>
                )}
              </div>
              {item.checkInTimestampS ? (
                <span className="small">
                  {localTimestamp(item.checkInTimestampS, language)}
                </span>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function FoodEditForm({
  food,
  language,
  busy,
  onSave,
}: {
  food: Food;
  language: Language;
  busy: boolean;
  onSave: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const t = words[language];
  const defaultCategory = Object.hasOwn(categories, food.category)
    ? food.category
    : "Other";

  return (
    <form className="subblock add-form" onSubmit={onSave}>
      <fieldset disabled={busy}>
        <label>
          {t.nameEn}
          <input
            name="name_en"
            defaultValue={food.nameEn}
            required
            maxLength={100}
          />
        </label>
        <label>
          {t.nameTh}
          <input
            name="name_th"
            defaultValue={food.nameTh}
            required
            maxLength={100}
          />
        </label>
        <label>
          {t.expiry}
          <input
            name="expiry"
            type="date"
            defaultValue={food.expiry}
            required
          />
        </label>
        <label>
          {t.category}
          <select name="category" defaultValue={defaultCategory}>
            {Object.keys(categories).map((category) => (
              <option key={category} value={category}>
                {categoryLabel(category, language)}
              </option>
            ))}
          </select>
        </label>
      </fieldset>
      <div className="form-actions">
        <button className="primary" disabled={busy} type="submit">
          {busy ? t.saving : t.save}
        </button>
      </div>
    </form>
  );
}

function readFormString(form: FormData, key: string): string {
  const value = form.get(key);
  return typeof value === "string" ? value.trim() : "";
}

interface FoodDetailProps {
  itemId: string;
  items: Food[];
  fridgeId: string;
  language: Language;
  onChanged: () => void;
}

export function FoodDetail(props: FoodDetailProps) {
  return (
    <FoodDetailEditor
      key={JSON.stringify([props.fridgeId, props.itemId])}
      {...props}
    />
  );
}

function FoodMissingNotice({
  fridgeId,
  language,
}: {
  fridgeId: string;
  language: Language;
}) {
  const th = language === "th";
  const t = words[language];
  return (
    <section className="food-detail panel">
      <output className="sub">{t.itemMissing}</output>
      <div>
        <Link
          className="primary"
          to={"/fridges/" + encodeURIComponent(fridgeId)}
        >
          <ArrowLeft size={18} aria-hidden="true" />
          {th ? "กลับไปหน้ารายการอาหาร" : "Back to food list"}
        </Link>
      </div>
    </section>
  );
}

function FoodDetailHeader({
  fridgeId,
  food,
  language,
  notice,
  error,
  onDismissError,
}: {
  fridgeId: string;
  food: Food;
  language: Language;
  notice: string | null;
  error: string | null;
  onDismissError: () => void;
}) {
  const th = language === "th";
  return (
    <>
      <div className="page-head">
        <div className="page-head-copy">
          <Link
            className="btn sm"
            to={"/fridges/" + encodeURIComponent(fridgeId)}
          >
            <ArrowLeft size={16} aria-hidden="true" />
            {th ? "กลับ" : "Back"}
          </Link>
          <h1>{foodName(food, language)}</h1>
        </div>
        <Badge variant="neutral">
          {CAT_EMOJIS[food.category] ?? "📦"}{" "}
          {categoryLabel(food.category, language) || "—"}
        </Badge>
      </div>

      {notice && (
        <output>
          <Badge variant="lime">{notice}</Badge>
        </output>
      )}
      {error && (
        <StatusAlert
          action={
            <button type="button" className="btn sm" onClick={onDismissError}>
              {th ? "ปิด" : "Dismiss"}
            </button>
          }
        >
          {error}
        </StatusAlert>
      )}
    </>
  );
}

function FoodExpirySummary({
  food,
  groupSize,
  now,
  language,
}: {
  food: Food;
  groupSize: number;
  now: number;
  language: Language;
}) {
  const th = language === "th";
  const t = words[language];
  const status = foodStatus(food, now);
  const relText = relativeExpiryText(food, now, language);
  const advice = th
    ? food.adviceTh || food.adviceEn
    : food.adviceEn || food.adviceTh;

  return (
    <>
      <div className={`d-exp ${status}`}>
        <div>
          <strong>{relText}</strong>
          <p className="small">
            {t.expiry}: {expiryLabel(food.expiry, language)}
          </p>
        </div>
        <Badge variant={status === "unknown" ? "neutral" : status}>
          {t.duplicates}: {groupSize - 1}
        </Badge>
      </div>

      {advice && (
        <div className="subblock">
          <h3>{th ? "คำแนะนำการเก็บรักษา" : "Storage tip"}</h3>
          <p>{advice}</p>
        </div>
      )}
    </>
  );
}

function FoodDetailEditor({
  itemId,
  items,
  fridgeId,
  language,
  onChanged,
}: FoodDetailProps) {
  const th = language === "th";
  const t = words[language];
  const now = useNow();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const confirm = useConfirm();
  const group = foodGroups(items).find((entries) =>
    entries.some((entry) => entry.id === itemId),
  );
  const food = group?.find((entry) => entry.id === itemId);

  if (!group || !food) {
    return <FoodMissingNotice fridgeId={fridgeId} language={language} />;
  }

  const targetFood = food;
  const itemUrl =
    inventoryEndpoint(fridgeId) + "/" + encodeURIComponent(targetFood.id);

  async function saveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const nameEn = readFormString(form, "name_en");
    const nameTh = readFormString(form, "name_th");
    const expiry = readFormString(form, "expiry");
    const category = readFormString(form, "category") || "Other";

    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(itemUrl, {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(nameEn ? { name_en: nameEn } : {}),
          ...(nameTh ? { name_th: nameTh } : {}),
          estimated_expiry_date: expiry,
          category,
        }),
      });
      if (!res.ok) throw new Error("Update failed");
      onChanged();
      setEditing(false);
      setNotice(t.itemUpdated);
      toast.success(t.itemUpdated);
    } catch {
      setError(t.saveError);
      toast.error(t.saveError);
    } finally {
      setBusy(false);
    }
  }

  async function removeItem() {
    if (busy) return;
    if (!(await confirm(t.confirmDeleteFood, t.deleteFood, "take"))) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(itemUrl, {
        method: "DELETE",
        credentials: "same-origin",
      });
      if (!res.ok) throw new Error("Delete failed");
      onChanged();
      const removedLabel = foodName(targetFood, language);
      toast.success(t.deleteFood, {
        duration: 6000,
        action: {
          label: th ? "เลิกทำ" : "Undo",
          onClick: () =>
            restoreRemovedFood(
              fridgeId,
              targetFood,
              removedLabel,
              th,
              onChanged,
            ),
        },
      });
      void navigate("/fridges/" + encodeURIComponent(fridgeId), {
        replace: true,
      });
    } catch {
      setError(t.actionFailed);
      toast.error(t.actionFailed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="food-detail panel">
      <FoodDetailHeader
        fridgeId={fridgeId}
        food={targetFood}
        language={language}
        notice={notice}
        error={error}
        onDismissError={() => setError(null)}
      />

      <FoodPhoto
        key={JSON.stringify([fridgeId, targetFood.id, targetFood.hasPhoto])}
        fridgeId={fridgeId}
        food={targetFood}
        language={language}
      />

      <FoodExpirySummary
        food={targetFood}
        groupSize={group.length}
        now={now}
        language={language}
      />

      <FoodMatchingCopies
        group={group}
        currentFoodId={targetFood.id}
        fridgeId={fridgeId}
        language={language}
      />

      <div className="form-actions">
        <button
          type="button"
          className="btn"
          disabled={busy}
          onClick={() => {
            setEditing((prev) => !prev);
            setError(null);
          }}
        >
          <Pencil size={17} aria-hidden="true" />
          {editing ? t.cancel : t.editFood}
        </button>
        <button
          type="button"
          className="take-solid"
          disabled={busy}
          onClick={() => void removeItem()}
        >
          <Trash2 size={17} aria-hidden="true" />
          {t.deleteFood}
        </button>
      </div>

      {editing && (
        <FoodEditForm
          food={targetFood}
          language={language}
          busy={busy}
          onSave={(event) => void saveEdit(event)}
        />
      )}
    </section>
  );
}

async function prepareJpeg(file: File): Promise<string> {
  if (file.size > 25_000_000) throw new Error("Photo is too large");
  const url = URL.createObjectURL(file);
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
    URL.revokeObjectURL(url);
  } catch (err) {
    URL.revokeObjectURL(url);
    throw err;
  }
  const scale = Math.min(
    1,
    1440 / Math.max(image.naturalWidth, image.naturalHeight),
  );
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Photo processing unavailable");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const jpeg = canvas.toDataURL("image/jpeg", 0.8).split(",")[1];
  if (!jpeg || jpeg.length > 2_000_000) throw new Error("Photo is too large");
  return jpeg;
}

function AddFoodCategoryField({
  category,
  language,
  onChange,
}: {
  category: string;
  language: Language;
  onChange: (next: string) => void;
}) {
  const t = words[language];
  return (
    <div className="flex flex-col gap-2">
      <label>
        {t.category}
        <select
          name="category"
          value={category}
          onChange={(e) => onChange(e.target.value)}
        >
          {Object.keys(categories).map((cat) => (
            <option key={cat} value={cat}>
              {categoryLabel(cat, language)}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

function AddFoodPhotoField({
  photo,
  photoBusy,
  language,
  onSelect,
  onClear,
}: {
  photo: string | null;
  photoBusy: boolean;
  language: Language;
  onSelect: (file: File | undefined) => void;
  onClear: () => void;
}) {
  const t = words[language];
  return (
    <div className="photo-box">
      {!photo && (
        <span className="photo-drop-icon" aria-hidden="true">
          <ImageIcon size={18} />
        </span>
      )}
      <p className="text-sm font-semibold">{t.optionalPhoto}</p>
      {photo && (
        <img
          className="food-preview"
          src={"data:image/jpeg;base64," + photo}
          alt=""
        />
      )}
      <div className="form-actions">
        {([false, true] as const).map((camera) => (
          <label className="btn sm photo-label min-h-11" key={String(camera)}>
            {camera ? (
              <Camera size={16} aria-hidden="true" />
            ) : (
              <ImageIcon size={16} aria-hidden="true" />
            )}
            {camera ? t.takePhoto : t.pickPhoto}
            <input
              type="file"
              accept="image/*"
              capture={camera ? "environment" : undefined}
              disabled={photoBusy}
              onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = "";
                onSelect(file);
              }}
            />
          </label>
        ))}
        {photo && (
          <button type="button" className="btn sm min-h-11" onClick={onClear}>
            {t.removePhoto}
          </button>
        )}
      </div>
    </div>
  );
}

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
