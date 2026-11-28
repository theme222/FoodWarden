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
  const [failed, setFailed] = useState(false);
  const t = words[language];
  const emoji = CAT_EMOJIS[food.category] ?? "📦";

  if (!food.hasPhoto || failed) {
    return (
      <div className="d-photo">
        <div className="flex flex-col items-center gap-2 text-center">
          <span
            className="grid size-16 place-items-center rounded-full bg-card text-3xl shadow-xs"
            aria-hidden="true"
          >
            {emoji}
          </span>
          <p className="sub">{t.noPhoto}</p>
        </div>
      </div>
    );
  }
  return (
    <div className="d-photo">
      <img
        className="food-photo"
        src={
          inventoryEndpoint(fridgeId) +
          "/" +
          encodeURIComponent(food.id) +
          "/photo"
        }
        alt={foodName(food, language)}
        width={800}
        height={600}
        decoding="async"
        fetchPriority="high"
        onError={() => setFailed(true)}
      />
    </div>
  );
}
