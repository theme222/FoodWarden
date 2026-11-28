import { Camera, Image as ImageIcon } from "lucide-react";
import { categories, categoryLabel, words } from "@/i18n/words";
import type { Language } from "@/lib/types";

export function AddFoodCategoryField({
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

export function AddFoodPhotoField({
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
