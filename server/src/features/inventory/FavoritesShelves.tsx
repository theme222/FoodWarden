import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { categoryLabel, foodName } from "@/i18n/words";
import { CAT_EMOJIS } from "./food-helpers";
import { relativeExpiryText } from "./inventory-selectors";
import type { InventoryView } from "./useInventory";

export function FavoritesShelves({ view }: { view: InventoryView }) {
  const { th, now, fridgeId, language, shelves } = view;
  if (!shelves.length) return null;
  return (
    <div className="favwrap">
      {shelves.map((group) => (
        <section key={group.category} className="fgroup">
          <div className="fg-h">
            <div className="fg-title">
              <span className="fg-e" aria-hidden="true">
                {CAT_EMOJIS[group.category] ?? "📦"}
              </span>
              <span>{categoryLabel(group.category, language)}</span>
              <span className="fg-c">{group.entries.length}</span>
            </div>
          </div>
          <div className="shelf">
            {group.entries.map((entry) => {
              const title = entry.food
                ? foodName(entry.food, language)
                : th
                  ? entry.favorite?.name_th || entry.favorite?.name_en || "—"
                  : entry.favorite?.name_en || entry.favorite?.name_th || "—";
              const targetUrl = entry.food
                ? `/fridges/${encodeURIComponent(fridgeId)}/food/${encodeURIComponent(entry.food.id)}`
                : `/fridges/${encodeURIComponent(fridgeId)}/food/add`;

              return (
                <Link
                  key={entry.key}
                  to={targetUrl}
                  className={`tile${entry.inStock ? "" : "gone"}`}
                >
                  <div className="tile-img">
                    <span aria-hidden="true">
                      {CAT_EMOJIS[group.category] ?? "📦"}
                    </span>
                    {entry.food?.hasPhoto && (
                      <img
                        src={`/api/fridges/${encodeURIComponent(fridgeId)}/inventory/${encodeURIComponent(entry.food.id)}/photo`}
                        loading="lazy"
                        alt=""
                        onError={(event) => {
                          event.currentTarget.hidden = true;
                        }}
                      />
                    )}
                    {entry.count > 1 && (
                      <span className="qty-badge">×{entry.count}</span>
                    )}
                  </div>
                  <span className="tile-n">{title}</span>
                  <Badge
                    variant={
                      entry.inStock
                        ? entry.status === "unknown"
                          ? "neutral"
                          : entry.status
                        : "neutral"
                    }
                  >
                    {entry.food
                      ? relativeExpiryText(entry.food, now, language)
                      : th
                        ? "หมดสต็อก"
                        : "Out"}
                  </Badge>
                </Link>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
