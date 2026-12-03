import { Camera, Image as ImageIcon, PencilLine, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { StatusAlert } from "@/components/status-alert";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { Card } from "@/components/ui/card";
import { words } from "@/i18n/words";
import type { Language } from "@/lib/types";
import { cn } from "@/lib/utils";

export function AddFoodCaptureStep({
  fridgeId,
  language,
  photo,
  photoBusy,
  analyzing,
  photoError,
  analyzeError,
  onSelectPhoto,
  onClearPhoto,
  onAnalyze,
  onSkipToManual,
}: {
  fridgeId: string;
  language: Language;
  photo: string | null;
  photoBusy: boolean;
  analyzing: boolean;
  photoError: boolean;
  analyzeError: string | null;
  onSelectPhoto: (file: File | undefined) => void;
  onClearPhoto: () => void;
  onAnalyze: () => void;
  onSkipToManual: () => void;
}) {
  const th = language === "th";
  const t = words[language];
  const busy = photoBusy || analyzing;

  return (
    <Card className="mx-auto w-full max-w-2xl">
      <div className="flex flex-col gap-1">
        <h1 className="m-0 text-xl font-bold tracking-tight text-foreground sm:text-2xl">
          {t.addFood}
        </h1>
        <p className="m-0 text-sm text-muted-foreground">
          {th
            ? "ถ่ายหรือเลือกรูปอาหารเพื่อให้ AI เติมชื่อ หมวดหมู่ และวันหมดอายุให้ก่อน หรือข้ามไปกรอกเองก็ได้"
            : "Take or pick a food photo so AI can pre-fill the name, category, and expiry, or skip to enter manually."}
        </p>
      </div>

      <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed border-border bg-muted/30 p-6 text-center">
        {!photo ? (
          <>
            <span
              className="grid size-14 place-items-center rounded-full bg-card text-muted-foreground shadow-xs"
              aria-hidden="true"
            >
              <Camera size={26} />
            </span>
            <p className="m-0 text-sm font-semibold text-foreground">
              {th ? "เริ่มจากรูปถ่ายอาหาร" : "Start with a photo of your food"}
            </p>
          </>
        ) : (
          <img
            className="max-h-72 w-auto max-w-full rounded-lg border border-border object-contain"
            src={"data:image/jpeg;base64," + photo}
            alt=""
          />
        )}

        <div className="flex flex-wrap items-center justify-center gap-2.5">
          {([true, false] as const).map((camera) => (
            <label
              key={String(camera)}
              className={cn(
                buttonVariants({
                  variant: photo ? "outline" : camera ? "primary" : "outline",
                  size: photo ? "sm" : "lg",
                }),
                "min-h-11 cursor-pointer",
                busy && "pointer-events-none opacity-50",
              )}
            >
              {camera ? (
                <Camera size={17} aria-hidden="true" />
              ) : (
                <ImageIcon size={17} aria-hidden="true" />
              )}
              {camera ? t.takePhoto : t.pickPhoto}
              <input
                type="file"
                accept="image/*"
                capture={camera ? "environment" : undefined}
                disabled={busy}
                className="sr-only"
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  event.currentTarget.value = "";
                  onSelectPhoto(file);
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
              disabled={busy}
              onClick={onClearPhoto}
            >
              {t.removePhoto}
            </Button>
          )}
        </div>

        {photo && (
          <div className="flex w-full flex-col gap-2 pt-1 sm:flex-row sm:justify-center">
            <Button
              type="button"
              variant="primary"
              size="lg"
              className="min-h-11"
              disabled={busy}
              onClick={onAnalyze}
            >
              <Sparkles size={17} aria-hidden="true" />
              {analyzing
                ? th
                  ? "กำลังให้ AI วิเคราะห์…"
                  : "Analyzing with AI…"
                : th
                  ? "ให้ AI วิเคราะห์และเติมข้อมูล"
                  : "Analyze with AI"}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="min-h-11"
              disabled={busy}
              onClick={onSkipToManual}
            >
              <PencilLine size={17} aria-hidden="true" />
              {th ? "ใช้รูปนี้แล้วกรอกเอง" : "Use photo & fill manually"}
            </Button>
          </div>
        )}
      </div>

      {photoBusy && (
        <output className="text-xs text-muted-foreground">{t.loading}</output>
      )}
      {photoError && <StatusAlert>{t.fileError}</StatusAlert>}
      {analyzeError && (
        <StatusAlert
          action={
            photo ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onSkipToManual}
              >
                {th ? "กรอกเองต่อเลย" : "Fill manually"}
              </Button>
            ) : undefined
          }
        >
          {analyzeError}
        </StatusAlert>
      )}

      {!photo && (
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="min-h-11"
            disabled={busy}
            onClick={onSkipToManual}
          >
            <PencilLine size={16} aria-hidden="true" />
            {th ? "กรอกข้อมูลเองโดยไม่ใช้รูป" : "Enter manually without photo"}
          </Button>
          <Link
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "min-h-11",
            )}
            to={"/fridges/" + encodeURIComponent(fridgeId)}
          >
            {t.cancel}
          </Link>
        </div>
      )}
    </Card>
  );
}
