import { Heart, Star } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { StatusAlert } from "@/components/status-alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  lineAction,
  useFavorites,
  type Favorite,
} from "@/features/line/line-data";
import { categories, categoryLabel } from "@/i18n/words";
import type { Language } from "@/lib/types";
import { cn } from "@/lib/utils";

const copy = {
  th: {
    favorites: "ของโปรดของฉันในตู้นี้",
    private: "มีเพียงคุณที่เห็นรายการนี้ ทุกคนในครอบครัวเลือกของโปรดได้ต่างกัน",
    types: "หมวดอาหารโปรด",
    foods: "อาหารโปรด",
    loading: "กำลังโหลด…",
    loadError: "โหลดของโปรดไม่ได้",
    empty: "แตะดาวข้างอาหารที่ชอบ",
    categoryError: "บันทึกหมวดโปรดไม่สำเร็จ",
    remove: "ลบของโปรด ",
    removeError: "ลบไม่ได้",
    outOfStock: "หมดแล้ว · อาจต้องซื้อเพิ่ม",
  },
  en: {
    favorites: "My favorites in this fridge",
    private: "Only you see this list. Everyone has their own favorites.",
    types: "Favorite food types",
    foods: "Favorite foods",
    loading: "Loading…",
    loadError: "Could not load favorites",
    empty: "Star something you like in the food list above.",
    categoryError: "Could not save favorite categories",
    remove: "Remove favorite ",
    removeError: "Could not remove favorite",
    outOfStock: "Out of stock · buy more?",
  },
};

function useFavoritePreferences(fridgeId: string, language: Language) {
  const state = useFavorites(fridgeId);
  const [busy, setBusy] = useState(false);
  const t = copy[language];
  const base = `/api/fridges/${encodeURIComponent(fridgeId)}/favorites`;

  async function update(
    path: string,
    method: string,
    body: unknown,
    error: string,
  ) {
    if (busy) return;
    setBusy(true);
    try {
      await lineAction(base + path, method, body);
      await state.mutate();
    } catch {
      toast.error(error);
    } finally {
      setBusy(false);
    }
  }

  function toggle(category: string) {
    if (!state.data) return;
    const selected = new Set(state.data.categories);
    if (selected.has(category)) selected.delete(category);
    else selected.add(category);
    return update(
      "/categories",
      "PUT",
      { categories: [...selected] },
      t.categoryError,
    );
  }

  function remove(key: string) {
    return update("/" + key, "DELETE", undefined, t.removeError);
  }

  return { state, busy, toggle, remove };
}

type FavoritePreferences = ReturnType<typeof useFavoritePreferences>;

function FavoriteFoodRow({
  item,
  language,
  preferences,
}: {
  item: Favorite;
  language: Language;
  preferences: FavoritePreferences;
}) {
  const t = copy[language];
  const name = language === "th" ? item.name_th : item.name_en;
  const count =
    language === "th" ? `เหลือ ${item.count} ชิ้น` : `${item.count} left`;
  return (
    <li className="flex items-center justify-between gap-3 py-2.5">
      <div className="min-w-0">
        <strong className="block truncate text-sm font-semibold text-foreground">
          {name}
        </strong>
        <p className="m-0 text-xs text-muted-foreground">
          {item.count ? count : t.outOfStock}
        </p>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        disabled={preferences.busy}
        aria-label={t.remove + name}
        onClick={() => void preferences.remove(item.item_key)}
        className="text-star-on hover:text-star-ink"
      >
        <Star fill="currentColor" size={18} aria-hidden="true" />
      </Button>
    </li>
  );
}

function FavoriteContents({
  language,
  preferences,
}: {
  language: Language;
  preferences: FavoritePreferences;
}) {
  const { state, busy, toggle } = preferences;
  const t = copy[language];
  if (state.error) {
    return (
      <StatusAlert
        action={
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void state.mutate()}
          >
            {language === "th" ? "ลองใหม่" : "Retry"}
          </Button>
        }
      >
        {t.loadError}
      </StatusAlert>
    );
  }
  if (!state.data) {
    return (
      <div className="grid gap-2">
        <output className="text-sm text-muted-foreground">{t.loading}</output>
        <Skeleton className="h-12 w-full" />
      </div>
    );
  }
  const selected = new Set(state.data.categories);
  return (
    <div className="flex flex-col gap-3">
      <details className="rounded-lg border border-border/80 bg-muted/30 p-3">
        <summary className="cursor-pointer text-sm font-semibold text-foreground select-none">
          {t.types}
        </summary>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {Object.keys(categories).map((category) => {
            const isSelected = selected.has(category);
            return (
              <button
                key={category}
                type="button"
                className={cn(
                  "inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium transition-colors disabled:opacity-50",
                  isSelected
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-foreground hover:bg-muted/60",
                )}
                aria-pressed={isSelected}
                disabled={busy}
                onClick={() => void toggle(category)}
              >
                {categoryLabel(category, language)} (
                {state.data!.category_counts[category] ?? 0})
              </button>
            );
          })}
        </div>
      </details>
      <h3 className="m-0 text-sm font-semibold text-foreground">{t.foods}</h3>
      {!state.data.items.length ? (
        <p className="m-0 text-sm text-muted-foreground">{t.empty}</p>
      ) : (
        <ul className="m-0 divide-y divide-border p-0">
          {state.data.items.map((item) => (
            <FavoriteFoodRow
              key={item.item_key}
              item={item}
              language={language}
              preferences={preferences}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

export function FridgeFavorites({
  fridgeId,
  language,
}: {
  fridgeId: string;
  language: Language;
}) {
  const preferences = useFavoritePreferences(fridgeId, language);
  const t = copy[language];
  return (
    <Card className="flex flex-col gap-3">
      <h2 className="m-0 flex items-center gap-2 text-base font-bold text-foreground">
        <Heart size={19} className="text-primary" aria-hidden="true" />{" "}
        {t.favorites}
      </h2>
      <p className="m-0 text-sm text-muted-foreground">{t.private}</p>
      <FavoriteContents language={language} preferences={preferences} />
    </Card>
  );
}
