import { Camera, Image as ImageIcon } from "lucide-react";
import { useId, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { categories, categoryLabel, words } from "@/i18n/words";
import type { Language } from "@/lib/types";

export function PhotoPickerButtons({
  language,
  disabled,
  compact = false,
  hasPhoto = false,
  cameraFirst = false,
  onSelect,
}: {
  language: Language;
  disabled?: boolean;
  compact?: boolean;
  hasPhoto?: boolean;
  cameraFirst?: boolean;
  onSelect: (file: File | undefined) => void;
}) {
  const t = words[language];
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const size = compact || hasPhoto ? "sm" : "lg";

  function openPicker(input: HTMLInputElement | null) {
    if (disabled || !input) return;
    // Clear before opening so Cancel or picking the same image always triggers onChange cleanly on mobile.
    input.value = "";
    input.click();
  }

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    onSelect(file);
  }

  const order = cameraFirst
    ? ([true, false] as const)
    : ([false, true] as const);

  return (
    <>
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        disabled={disabled}
        tabIndex={-1}
        aria-hidden="true"
        className="hidden"
        onChange={handleFileChange}
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        disabled={disabled}
        tabIndex={-1}
        aria-hidden="true"
        className="hidden"
        onChange={handleFileChange}
      />
      {order.map((camera) => {
        const primary = !compact && !hasPhoto && camera;
        return (
          <Button
            key={String(camera)}
            type="button"
            variant={primary ? "primary" : "outline"}
            size={size}
            className="min-h-11"
            disabled={disabled}
            onClick={() =>
              openPicker(
                camera ? cameraInputRef.current : galleryInputRef.current,
              )
            }
          >
            {camera ? (
              <Camera size={compact ? 16 : 17} aria-hidden="true" />
            ) : (
              <ImageIcon size={compact ? 16 : 17} aria-hidden="true" />
            )}
            {camera ? t.takePhoto : t.pickPhoto}
          </Button>
        );
      })}
    </>
  );
}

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
  const selectId = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={selectId}>{t.category}</Label>
      <input type="hidden" name="category" value={category} />
      <Select
        value={category}
        onValueChange={(next) => {
          if (next) onChange(next);
        }}
      >
        <SelectTrigger
          id={selectId}
          aria-label={t.category}
          className="w-full justify-between"
        >
          <SelectValue>{categoryLabel(category, language)}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          {Object.keys(categories).map((cat) => (
            <SelectItem key={cat} value={cat}>
              {categoryLabel(cat, language)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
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
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border bg-muted/30 p-5 text-center">
      {!photo && (
        <span
          className="grid size-11 place-items-center rounded-full bg-card text-muted-foreground shadow-xs"
          aria-hidden="true"
        >
          <ImageIcon size={20} />
        </span>
      )}
      <p className="m-0 text-sm font-semibold text-foreground">
        {t.optionalPhoto}
      </p>
      {photo && (
        <img
          className="max-h-56 w-auto max-w-full rounded-lg border border-border object-contain"
          src={"data:image/jpeg;base64," + photo}
          alt=""
        />
      )}
      <div className="flex flex-wrap items-center justify-center gap-2">
        <PhotoPickerButtons
          language={language}
          disabled={photoBusy}
          compact
          hasPhoto={Boolean(photo)}
          onSelect={onSelect}
        />
        {photo && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="min-h-11"
            onClick={onClear}
          >
            {t.removePhoto}
          </Button>
        )}
      </div>
    </div>
  );
}
