import { useState } from "react";
import { foodName, words } from "@/i18n/words";
import type { Food, Language } from "@/lib/types";
import { CAT_EMOJIS } from "./food-helpers";
import { inventoryEndpoint } from "./restore-food";

export function FoodPhoto({
  fridgeId,
  food,
  language,
}: {
  fridgeId: string;
  food: Food;
  language: Language;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const t = words[language];
  const emoji = CAT_EMOJIS[food.category] ?? "📦";
  const photoSrc =
    inventoryEndpoint(fridgeId) + "/" + encodeURIComponent(food.id) + "/photo";
  const failed = failedSrc === photoSrc;

  if (!food.hasPhoto || failed) {
    return (
      <div className="grid min-h-44 place-items-center rounded-xl border border-border bg-muted/40 p-6">
        <div className="flex flex-col items-center gap-2 text-center">
          <span
            className="grid size-16 place-items-center rounded-full bg-card text-3xl shadow-xs"
            aria-hidden="true"
          >
            {emoji}
          </span>
          <p className="m-0 text-sm text-muted-foreground">{t.noPhoto}</p>
        </div>
      </div>
    );
  }
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-muted/30">
      <img
        className="max-h-72 w-full object-contain"
        src={photoSrc}
        alt={foodName(food, language)}
        width={800}
        height={600}
        decoding="async"
        fetchPriority="high"
        onError={() => setFailedSrc(photoSrc)}
      />
    </div>
  );
}
