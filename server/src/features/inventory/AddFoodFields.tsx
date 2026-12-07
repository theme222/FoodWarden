import { Camera, Image as ImageIcon } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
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
import { CameraCaptureDialog } from "./CameraCaptureDialog";

type PickerKind = "camera" | "gallery";

function usePhotoPicker(
  onSelect: (file: File | undefined) => void,
  disabled?: boolean,
) {
  const activeInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      activeInputRef.current?.remove();
      activeInputRef.current = null;
    };
  }, []);

  return useCallback(
    (kind: PickerKind) => {
      if (disabled) return;
      activeInputRef.current?.remove();
      activeInputRef.current = null;

      const input = document.createElement("input");
      input.type = "file";
      input.accept = "image/*";
      input.className = "sr-only";
      input.tabIndex = -1;
      input.setAttribute("aria-hidden", "true");
      if (kind === "camera") {
        input.setAttribute("capture", "environment");
      }
      activeInputRef.current = input;

      function cleanup() {
        input.remove();
        if (activeInputRef.current === input) {
          activeInputRef.current = null;
        }
      }

      input.addEventListener(
        "change",
        () => {
          if (activeInputRef.current !== input) return;
          const file = input.files?.[0];
          cleanup();
          onSelect(file);
        },
        { once: true },
      );
      input.addEventListener("cancel", cleanup, { once: true });

      document.body.appendChild(input);
      try {
        if (typeof input.showPicker === "function") {
          input.showPicker();
        } else {
          input.click();
        }
      } catch {
        try {
          input.click();
        } catch {
          cleanup();
        }
      }
    },
    [disabled, onSelect],
  );
}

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
  const [cameraOpen, setCameraOpen] = useState(false);
  const size = compact || hasPhoto ? "sm" : "lg";
  const openPicker = usePhotoPicker(onSelect, disabled);

  const handleOpenDeviceCamera = useCallback(() => {
    openPicker("camera");
  }, [openPicker]);

  const handleChooseGallery = useCallback(() => {
    openPicker("gallery");
  }, [openPicker]);

  const order = cameraFirst
    ? ([true, false] as const)
    : ([false, true] as const);

  return (
    <>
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
            onClick={() => {
              if (camera) {
                if (
                  typeof navigator !== "undefined" &&
                  typeof navigator.mediaDevices?.getUserMedia === "function"
                ) {
                  setCameraOpen(true);
                  return;
                }
                openPicker("camera");
                return;
              }
              openPicker("gallery");
            }}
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
      <CameraCaptureDialog
        open={cameraOpen}
        language={language}
        onOpenChange={setCameraOpen}
        onCapture={(file) => onSelect(file)}
        onOpenDeviceCamera={handleOpenDeviceCamera}
        onChooseGallery={handleChooseGallery}
      />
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
