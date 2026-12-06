import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { categoryLabel, foodName } from "@/i18n/words";
import { cn } from "@/lib/utils";
import { CAT_EMOJIS } from "./food-helpers";
import { relativeExpiryText } from "./inventory-selectors";
import type { InventoryView } from "./useInventory";

export function FavoritesShelves({ view }: { view: InventoryView }) {
  const { th, now, fridgeId, language, shelves } = view;
  if (!shelves.length) return null;
  return (
    <div className="flex flex-col gap-4">
      {shelves.map((group) => (
        <section
          key={group.category}
          className="flex flex-col gap-2.5 rounded-xl border border-border bg-card p-4 shadow-xs"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-semibold text-foreground">
              <span className="text-lg" aria-hidden="true">
                {CAT_EMOJIS[group.category] ?? "📦"}
              </span>
              <span className="text-sm">
                {categoryLabel(group.category, language)}
              </span>
              <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground tabular-nums">
                {group.entries.length}
              </span>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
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
                  className={cn(
                    "flex flex-col gap-2 rounded-lg border border-border/80 bg-background/70 p-2.5 text-foreground no-underline transition-colors hover:border-primary/35 hover:bg-muted/40",
                    !entry.inStock && "opacity-60",
                  )}
                >
                  <div className="relative flex aspect-square items-center justify-center overflow-hidden rounded-md bg-muted text-3xl">
                    <span aria-hidden="true">
                      {CAT_EMOJIS[group.category] ?? "📦"}
                    </span>
                    {entry.food?.hasPhoto && (
                      <img
                        src={`/api/fridges/${encodeURIComponent(fridgeId)}/inventory/${encodeURIComponent(entry.food.id)}/photo`}
                        loading="lazy"
                        alt=""
                        className="absolute inset-0 size-full object-cover"
                        onError={(event) => {
                          event.currentTarget.hidden = true;
                        }}
                      />
                    )}
                    {entry.count > 1 && (
                      <span className="absolute right-1.5 bottom-1.5 rounded-md bg-foreground/80 px-1.5 py-0.5 text-xs font-semibold text-background tabular-nums">
                        ×{entry.count}
                      </span>
                    )}
                  </div>
                  <span className="line-clamp-2 py-0.5 text-sm leading-relaxed font-semibold break-words text-foreground">
                    {title}
                  </span>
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
