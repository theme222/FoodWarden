import { Camera, Image as ImageIcon } from "lucide-react";
import { useId } from "react";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { Label } from "@/components/ui/label";
import { categories, categoryLabel, words } from "@/i18n/words";
import type { Language } from "@/lib/types";
import { cn } from "@/lib/utils";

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
      <select
        id={selectId}
        name="category"
        className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm font-normal text-foreground shadow-xs outline-none focus-visible:outline-2 focus-visible:outline-ring max-md:h-11"
        value={category}
        onChange={(e) => onChange(e.target.value)}
      >
        {Object.keys(categories).map((cat) => (
          <option key={cat} value={cat}>
            {categoryLabel(cat, language)}
          </option>
        ))}
      </select>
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
        {([false, true] as const).map((camera) => (
          <label
            key={String(camera)}
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "min-h-11 cursor-pointer",
              photoBusy && "pointer-events-none opacity-50",
            )}
          >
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
              className="sr-only"
              onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = "";
                onSelect(file);
              }}
            />
          </label>
        ))}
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
