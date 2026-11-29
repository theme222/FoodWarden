import { useId, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
    <div className="flex flex-col gap-2.5 rounded-xl border border-border bg-muted/35 p-4">
      <p className="m-0 text-xs font-medium text-muted-foreground">
        {t.matching}
      </p>
      <ul className="m-0 flex flex-col gap-2 p-0">
        {group.map((item, index) => {
          const sourceText =
            item.checkInSource === "CAMERA" ? cameraLabel : manualLabel;
          return (
            <li
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/70 bg-card px-3 py-2"
            >
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  className={buttonVariants({
                    variant: item.id === currentFoodId ? "primary" : "outline",
                    size: "sm",
                  })}
                  to={foodRoute(fridgeId, item.id)}
                  aria-current={item.id === currentFoodId ? "page" : undefined}
                >
                  {t.itemNumber} {index + 1}
                </Link>
                {item.checkInSource && (
                  <Badge variant="neutral">{sourceText}</Badge>
                )}
                {typeof item.confidence === "number" && (
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {Math.round(item.confidence * 100)}%
                  </span>
                )}
              </div>
              {item.checkInTimestampS ? (
                <span className="text-xs text-muted-foreground">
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
  const formId = useId();
  const defaultCategory = Object.hasOwn(categories, food.category)
    ? food.category
    : "Other";
  const [category, setCategory] = useState(defaultCategory);

  return (
    <form
      className="flex flex-col gap-4 rounded-xl border border-border bg-muted/35 p-4"
      onSubmit={onSave}
    >
      <fieldset
        disabled={busy}
        className="m-0 flex flex-col gap-3 border-0 p-0"
      >
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${formId}-name-en`}>{t.nameEn}</Label>
          <Input
            id={`${formId}-name-en`}
            name="name_en"
            defaultValue={food.nameEn}
            required
            maxLength={100}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${formId}-name-th`}>{t.nameTh}</Label>
          <Input
            id={`${formId}-name-th`}
            name="name_th"
            defaultValue={food.nameTh}
            required
            maxLength={100}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${formId}-expiry`}>{t.expiry}</Label>
          <Input
            id={`${formId}-expiry`}
            name="expiry"
            type="date"
            defaultValue={food.expiry}
            required
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${formId}-category`}>{t.category}</Label>
          <input type="hidden" name="category" value={category} />
          <Select
            value={category}
            onValueChange={(next) => {
              if (next) setCategory(next);
            }}
          >
            <SelectTrigger
              id={`${formId}-category`}
              aria-label={t.category}
              className="w-full justify-between"
            >
              <SelectValue>{categoryLabel(category, language)}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {Object.keys(categories).map((itemCategory) => (
                <SelectItem key={itemCategory} value={itemCategory}>
                  {categoryLabel(itemCategory, language)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </fieldset>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="primary" disabled={busy} type="submit">
          {busy ? t.saving : t.save}
        </Button>
      </div>
    </form>
  );
}
