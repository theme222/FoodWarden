import { ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";
import { StatusAlert } from "@/components/status-alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { Card } from "@/components/ui/card";
import { categoryLabel, foodName, words } from "@/i18n/words";
import { expiryLabel } from "@/lib/format";
import type { Food, Language } from "@/lib/types";
import { cn } from "@/lib/utils";
import { CAT_EMOJIS } from "./food-helpers";
import { foodStatus, relativeExpiryText } from "./inventory-selectors";

function expiryBannerTone(status: ReturnType<typeof foodStatus>): string {
  if (status === "fresh") {
    return "border-fresh-border bg-fresh-surface text-fresh-ink";
  }
  if (status === "soon") {
    return "border-soon-border bg-soon-surface text-soon-ink";
  }
  if (status === "expired") {
    return "border-bad-border bg-bad-surface text-bad-ink";
  }
  return "border-border bg-muted/40 text-foreground";
}

export function FoodMissingNotice({
  fridgeId,
  language,
}: {
  fridgeId: string;
  language: Language;
}) {
  const th = language === "th";
  const t = words[language];
  return (
    <Card className="mx-auto w-full max-w-2xl">
      <output className="text-sm text-muted-foreground">{t.itemMissing}</output>
      <div>
        <Link
          className={buttonVariants({ variant: "primary" })}
          to={"/fridges/" + encodeURIComponent(fridgeId)}
        >
          <ArrowLeft size={18} aria-hidden="true" />
          {th ? "กลับไปหน้ารายการอาหาร" : "Back to food list"}
        </Link>
      </div>
    </Card>
  );
}

export function FoodDetailHeader({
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
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-2">
          <Link
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "w-fit",
            )}
            to={"/fridges/" + encodeURIComponent(fridgeId)}
          >
            <ArrowLeft size={16} aria-hidden="true" />
            {th ? "กลับ" : "Back"}
          </Link>
          <h1 className="m-0 text-xl font-bold tracking-tight break-words text-foreground sm:text-2xl">
            {foodName(food, language)}
          </h1>
        </div>
        <Badge variant="neutral" className="shrink-0">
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
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onDismissError}
            >
              {th ? "ปิด" : "Dismiss"}
            </Button>
          }
        >
          {error}
        </StatusAlert>
      )}
    </>
  );
}

export function FoodExpirySummary({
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
      <div
        className={cn(
          "flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3.5",
          expiryBannerTone(status),
        )}
      >
        <div className="flex flex-col gap-0.5">
          <strong className="text-base font-bold">{relText}</strong>
          <p className="m-0 text-xs opacity-85">
            {t.expiry}: {expiryLabel(food.expiry, language)}
          </p>
        </div>
        <Badge variant={status === "unknown" ? "neutral" : status}>
          {t.duplicates}: {groupSize - 1}
        </Badge>
      </div>

      {advice && (
        <div className="flex flex-col gap-1.5 rounded-xl border border-border bg-muted/35 p-4">
          <h3 className="m-0 text-sm font-semibold text-foreground">
            {th ? "คำแนะนำการเก็บรักษา" : "Storage tip"}
          </h3>
          <p className="m-0 text-sm leading-relaxed break-words text-muted-foreground">
            {advice}
          </p>
        </div>
      )}
    </>
  );
}
