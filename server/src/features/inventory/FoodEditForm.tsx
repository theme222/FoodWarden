import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { categories, categoryLabel, words } from "@/i18n/words";
import { localTimestamp } from "@/lib/format";
import type { Food, Language } from "@/lib/types";
import { foodRoute } from "./food-helpers";

export function FoodMatchingCopies({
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
                  to={foodRoute(fridgeId, item.id)}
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

export function FoodEditForm({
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
