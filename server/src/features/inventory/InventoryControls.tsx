import { Plus, Search, SlidersHorizontal, Square, Star, X } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { categories, categoryLabel, words } from "@/i18n/words";
import { cn } from "@/lib/utils";
import type { InventoryFilter, InventorySort } from "./inventory-selectors";
import type { InventoryView } from "./useInventory";

function summaryToneClass(
  key: InventoryFilter,
  active: boolean,
  hasItems: boolean,
): string {
  if (!active) {
    return hasItems || key === "all"
      ? "border-border bg-card text-foreground hover:bg-muted/50"
      : "border-border bg-card text-muted-foreground hover:bg-muted/40";
  }
  if (key === "all") {
    return "border-primary bg-primary text-primary-foreground shadow-xs";
  }
  if (key === "fresh") {
    return "border-fresh bg-fresh-surface text-fresh-ink ring-1 ring-fresh/40 shadow-xs";
  }
  if (key === "soon") {
    return "border-soon bg-soon-surface text-soon-ink ring-1 ring-soon/40 shadow-xs";
  }
  return "border-destructive bg-bad-surface text-bad-ink ring-1 ring-destructive/40 shadow-xs";
}

const summaryDotClass: Partial<Record<InventoryFilter, string>> = {
  fresh: "bg-fresh",
  soon: "bg-soon",
  expired: "bg-destructive",
};

function InventorySummary({ view }: { view: InventoryView }) {
  const { th, language, summaryCounts, filter, setFilter } = view;
  const summary: Array<[InventoryFilter, string, number]> = [
    ["all", th ? "ทั้งหมด" : "All", summaryCounts.total],
    ["fresh", th ? "ยังสด" : "Fresh", summaryCounts.fresh],
    ["soon", words[language].expiringSoon, summaryCounts.soon],
    ["expired", th ? "หมดอายุ" : "Expired", summaryCounts.expired],
  ];

  return (
    <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 sm:gap-2.5">
      {summary.map(([key, label, count]) => {
        const active = filter === key;
        const dotClass = summaryDotClass[key];
        return (
          <button
            type="button"
            key={key}
            className={cn(
              "flex min-h-11 min-w-0 cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left transition-colors sm:px-3.5",
              summaryToneClass(key, active, count > 0),
            )}
            aria-pressed={active}
            onClick={() => setFilter(key)}
          >
            <span className="inline-flex min-w-0 items-center gap-1.5 text-xs leading-normal font-medium">
              {dotClass && (
                <span
                  className={cn("size-2 shrink-0 rounded-full", dotClass)}
                  aria-hidden="true"
                />
              )}
              <span className="min-w-0 truncate leading-normal">{label}</span>
            </span>
            <strong className="shrink-0 text-sm leading-none font-bold tabular-nums sm:text-base">
              {count}
            </strong>
          </button>
        );
      })}
    </div>
  );
}

function InventoryFilters({
  view,
  onSearchFocusChange,
}: {
  view: InventoryView;
  onSearchFocusChange: (focused: boolean) => void;
}) {
  const {
    language,
    th,
    search,
    setSearch,
    category,
    setCategory,
    sort,
    setSort,
    favoritesOnly,
    setFavoritesOnly,
  } = view;
  const sortLabels: Record<InventorySort, string> = {
    expiry: th ? "หมดอายุก่อน → หลัง" : "Expired → fresh",
    fresh: th ? "หมดอายุหลัง → ก่อน" : "Fresh → expired",
    name: th ? "เรียงตามชื่อ" : "Name A–Z",
  };
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-1.5">
        <div className="relative flex min-w-0 flex-1 items-center">
          <Search
            size={18}
            className="pointer-events-none absolute left-3 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            enterKeyHint="search"
            aria-label={th ? "ค้นหาอาหาร" : "Search food"}
            className="pl-9"
            value={search}
            onFocus={() => onSearchFocusChange(true)}
            onBlur={() => onSearchFocusChange(false)}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={th ? "ค้นหาอาหาร…" : "Search food…"}
          />
        </div>
        {search && (
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-11"
            aria-label={th ? "ล้างคำค้นหา" : "Clear search"}
            onClick={() => setSearch("")}
          >
            <X size={16} aria-hidden="true" />
          </Button>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Select
          value={category || "__all__"}
          onValueChange={(next) =>
            setCategory(next === "__all__" || !next ? "" : next)
          }
        >
          <SelectTrigger
            aria-label={th ? "หมวดอาหาร" : "Food type"}
            className="w-auto min-w-[7.5rem] flex-1 sm:flex-none"
          >
            <SelectValue>
              {category
                ? categoryLabel(category, language)
                : th
                  ? "ทุกหมวด"
                  : "All types"}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__all__">
              {th ? "ทุกหมวด" : "All types"}
            </SelectItem>
            {Object.keys(categories).map((value) => (
              <SelectItem key={value} value={value}>
                {categoryLabel(value, language)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <button
          type="button"
          className={cn(
            "inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-sm font-medium transition-colors max-md:h-11",
            favoritesOnly
              ? "border-star-on bg-star-on/15 text-star-ink"
              : "border-border bg-card text-foreground shadow-xs hover:bg-muted/50",
          )}
          aria-pressed={favoritesOnly}
          onClick={() => setFavoritesOnly(!favoritesOnly)}
        >
          <Star
            size={16}
            fill={favoritesOnly ? "currentColor" : "none"}
            className={favoritesOnly ? "text-star-on" : "text-muted-foreground"}
            aria-hidden="true"
          />
          {th ? "ของโปรด" : "Favorites"}
        </button>
        <Select
          value={sort}
          onValueChange={(next) => {
            if (next) setSort(next as InventorySort);
          }}
        >
          <SelectTrigger
            aria-label={th ? "เรียงลำดับ" : "Sort"}
            className="w-auto min-w-[9rem] flex-1 sm:flex-none"
          >
            <span className="flex min-w-0 items-center gap-1.5">
              <SlidersHorizontal
                size={15}
                className="shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              <SelectValue>
                <span className="block min-w-0 truncate leading-normal">
                  {sortLabels[sort]}
                </span>
              </SelectValue>
            </span>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="expiry">{sortLabels.expiry}</SelectItem>
            <SelectItem value="fresh">{sortLabels.fresh}</SelectItem>
            <SelectItem value="name">{sortLabels.name}</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}

export function InventoryToolbar({
  view,
  onSearchFocusChange,
}: {
  view: InventoryView;
  onSearchFocusChange: (focused: boolean) => void;
}) {
  const {
    th,
    fridgeId,
    selecting,
    setSelecting,
    setSelected,
    busy,
    items,
    favoritesOnly,
    setFavoritesOnly,
    favorites,
    showShelves,
  } = view;
  const hasSavedFavorites = Boolean(
    favorites.data?.items.length || favorites.data?.categories.length,
  );
  const showAddFood = items.length > 0 || showShelves;
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <h2
          id="food-title"
          tabIndex={-1}
          className="m-0 text-lg font-bold tracking-tight text-foreground outline-none"
        >
          {th ? "อาหารในตู้เย็น" : "Food in the fridge"}
        </h2>
        {showAddFood && (
          <div className="flex flex-wrap items-center gap-2">
            {items.length > 0 && (
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => {
                  setSelecting(!selecting);
                  setSelected(new Set());
                }}
              >
                {!selecting && <Square size={17} aria-hidden="true" />}
                {selecting ? (th ? "เสร็จ" : "Done") : th ? "เลือก" : "Select"}
              </Button>
            )}
            <Link
              className={buttonVariants({ variant: "primary" })}
              to={`/fridges/${encodeURIComponent(fridgeId)}/food/add`}
            >
              <Plus size={18} aria-hidden="true" />
              {th ? "เพิ่มอาหาร" : "Add food"}
            </Link>
          </div>
        )}
      </div>
      {items.length > 0 ? (
        <>
          <InventorySummary view={view} />
          <InventoryFilters
            view={view}
            onSearchFocusChange={onSearchFocusChange}
          />
        </>
      ) : (
        (favoritesOnly || hasSavedFavorites) && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className={cn(
                "inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-sm font-medium transition-colors max-md:h-11",
                favoritesOnly
                  ? "border-star-on bg-star-on/15 text-star-ink"
                  : "border-border bg-card text-foreground shadow-xs hover:bg-muted/50",
              )}
              aria-pressed={favoritesOnly}
              onClick={() => setFavoritesOnly(!favoritesOnly)}
            >
              <Star
                size={16}
                fill={favoritesOnly ? "currentColor" : "none"}
                className={
                  favoritesOnly ? "text-star-on" : "text-muted-foreground"
                }
                aria-hidden="true"
              />
              {th ? "ของโปรด" : "Favorites"}
            </button>
          </div>
        )
      )}
    </>
  );
}
