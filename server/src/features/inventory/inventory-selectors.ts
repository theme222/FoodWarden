import type { Favorite } from "@/features/line/line-data";
import type { Food, Language } from "@/lib/types";
import { foodGroups } from "./fefo";

export type FoodStatus = "expired" | "soon" | "fresh" | "unknown";
export type InventoryFilter = "all" | "expired" | "soon" | "fresh";
export type InventorySort = "expiry" | "fresh" | "name";

export function bangkokDateIso(timeS: number): string {
  const safeS = Number.isFinite(timeS) ? Math.max(0, timeS) : 0;
  return new Date((safeS + 7 * 3600) * 1000).toISOString().slice(0, 10);
}

/** Compute whole calendar days until expiry in Asia/Bangkok (UTC+7). */
function daysLeft(expiry: string, nowS: number): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(expiry)) return Number.NaN;
  const target = new Date(`${expiry}T00:00:00Z`);
  if (
    !Number.isFinite(target.getTime()) ||
    target.toISOString().slice(0, 10) !== expiry
  ) {
    return Number.NaN;
  }
  const today = bangkokDateIso(nowS);
  return Math.round(
    (target.getTime() - Date.parse(`${today}T00:00:00Z`)) / 86_400_000,
  );
}

export function foodStatus(
  food: Pick<Food, "expiry">,
  nowS: number,
): FoodStatus {
  const days = daysLeft(food.expiry, nowS);
  if (!Number.isFinite(days)) return "unknown";
  if (days < 0) return "expired";
  if (days <= 3) return "soon";
  return "fresh";
}

/** Human-friendly relative expiry countdown suitable for cards and compact tiles. */
export function relativeExpiryText(
  food: Pick<Food, "expiry">,
  nowS: number,
  language: Language,
): string {
  const th = language === "th";
  const days = daysLeft(food.expiry, nowS);
  if (!Number.isFinite(days)) return th ? "ไม่ทราบวันหมดอายุ" : "Expiry unknown";
  if (days < -1) {
    return th
      ? `หมดอายุ ${Math.abs(days)} วัน`
      : `Expired ${Math.abs(days)}d ago`;
  }
  if (days === -1) return th ? "หมดอายุเมื่อวาน" : "Expired yesterday";
  if (days === 0) return th ? "หมดอายุวันนี้" : "Expires today";
  if (days === 1) return th ? "พรุ่งนี้" : "Tomorrow";
  if (days <= 14) return th ? `อีก ${days} วัน` : `${days} days left`;
  if (days < 45) {
    const weeks = Math.max(2, Math.round(days / 7));
    return th ? `อีก ${weeks} สัปดาห์` : `In ${weeks} weeks`;
  }
  if (days < 345) {
    const months = Math.max(2, Math.round(days / 30));
    return th ? `อีก ${months} เดือน` : `In ${months} months`;
  }
  const years = Math.max(1, Math.round(days / 365));
  return th ? `อีก ${years} ปี` : years === 1 ? "In 1 year" : `In ${years} years`;
}

export function foodIdentityKey(
  nameTh: string,
  nameEn: string,
  category: string,
): string {
  return JSON.stringify(
    [nameTh, nameEn, category].map((part) =>
      part.trim().normalize("NFKC").toLowerCase(),
    ),
  );
}

export interface InventorySummaryCounts {
  total: number;
  expired: number;
  soon: number;
  fresh: number;
  unknown: number;
}

export function summarizeInventory(
  items: readonly Food[],
  nowS: number,
): InventorySummaryCounts {
  let expired = 0;
  let soon = 0;
  let fresh = 0;
  let unknown = 0;
  for (const item of items) {
    const st = foodStatus(item, nowS);
    if (st === "expired") expired++;
    else if (st === "soon") soon++;
    else if (st === "fresh") fresh++;
    else unknown++;
  }
  return {
    total: items.length,
    expired,
    soon,
    fresh,
    unknown,
  };
}

function compareGroups(
  a: Food[],
  b: Food[],
  sort: InventorySort,
  language: Language,
): number {
  const firstA = a[0]!;
  const firstB = b[0]!;
  if (sort === "name") {
    const labelA =
      (language === "th"
        ? firstA.nameTh || firstA.nameEn
        : firstA.nameEn || firstA.nameTh) || "";
    const labelB =
      (language === "th"
        ? firstB.nameTh || firstB.nameEn
        : firstB.nameEn || firstB.nameTh) || "";
    return labelA.localeCompare(labelB, language);
  }
  if (sort === "fresh") {
    return (firstB.expiry || "0000-00-00").localeCompare(
      firstA.expiry || "0000-00-00",
    );
  }
  return (firstA.expiry || "9999-99-99").localeCompare(
    firstB.expiry || "9999-99-99",
  );
}

export function filterAndSortInventory(
  items: readonly Food[],
  params: {
    search: string;
    category: string;
    filter: InventoryFilter;
    sort: InventorySort;
    favoritesOnly: boolean;
    favoriteCategories: ReadonlySet<string>;
    favoriteFoodKeys: ReadonlySet<string>;
    nowS: number;
    language: Language;
  },
): { visible: Food[]; groups: Food[][] } {
  const term = params.search.trim().normalize("NFKC").toLowerCase();
  const visible = items.filter((food) => {
    const matchesTerm =
      !term ||
      `${food.nameTh} ${food.nameEn}`
        .normalize("NFKC")
        .toLowerCase()
        .includes(term);
    const matchesCategory =
      !params.category || food.category === params.category;
    const matchesStatus =
      params.filter === "all" ||
      foodStatus(food, params.nowS) === params.filter;
    const matchesFavorite =
      !params.favoritesOnly ||
      params.favoriteCategories.has(food.category) ||
      params.favoriteFoodKeys.has(
        foodIdentityKey(food.nameTh, food.nameEn, food.category),
      );
    return matchesTerm && matchesCategory && matchesStatus && matchesFavorite;
  });

  const groups = foodGroups(visible).sort((a, b) =>
    compareGroups(a, b, params.sort, params.language),
  );

  return { visible, groups };
}

interface FavoriteShelfEntry {
  key: string;
  food: Food | null;
  favorite: Favorite | null;
  count: number;
  inStock: boolean;
  status: FoodStatus;
}

export interface FavoriteShelfGroup {
  category: string;
  categoryStarred: boolean;
  entries: FavoriteShelfEntry[];
}

export function buildFavoriteShelves(
  items: readonly Food[],
  favorites: { items: Favorite[]; categories: string[] } | undefined,
  nowS: number,
  options?: {
    filter?: InventoryFilter;
    category?: string;
    sort?: InventorySort;
    language?: Language;
  },
): FavoriteShelfGroup[] {
  if (!favorites) return [];
  const activeFilter = options?.filter ?? "all";
  const activeCategory = options?.category ?? "";
  const activeSort = options?.sort ?? "expiry";
  const language = options?.language ?? "th";

  const favCategories = new Set(favorites.categories);
  const favByKey = new Map<string, Favorite>();
  for (const fav of favorites.items) {
    favByKey.set(foodIdentityKey(fav.name_th, fav.name_en, fav.category), fav);
  }

  const byCategory = new Map<string, Map<string, FavoriteShelfEntry>>();
  const ensureCat = (cat: string) => {
    const key = cat || "Other";
    let bucket = byCategory.get(key);
    if (!bucket) {
      bucket = new Map();
      byCategory.set(key, bucket);
    }
    return bucket;
  };

  for (const group of foodGroups([...items]).sort((a, b) =>
    compareGroups(a, b, activeSort, language),
  )) {
    const head = group[0]!;
    if (activeCategory && head.category !== activeCategory) continue;
    const st = foodStatus(head, nowS);
    if (activeFilter !== "all" && st !== activeFilter) continue;
    const idKey = foodIdentityKey(head.nameTh, head.nameEn, head.category);
    const fav = favByKey.get(idKey) ?? null;
    if (!fav && !favCategories.has(head.category)) continue;
    const bucket = ensureCat(head.category);
    const existing = bucket.get(idKey);
    if (!existing) {
      bucket.set(idKey, {
        key: idKey,
        food: head,
        favorite: fav,
        count: group.length,
        inStock: true,
        status: st,
      });
    } else {
      existing.count += group.length;
    }
  }

  if (activeFilter === "all") {
    for (const fav of favorites.items) {
      if (activeCategory && fav.category !== activeCategory) continue;
      const idKey = foodIdentityKey(fav.name_th, fav.name_en, fav.category);
      const bucket = ensureCat(fav.category);
      if (!bucket.has(idKey)) {
        bucket.set(idKey, {
          key: idKey,
          food: null,
          favorite: fav,
          count: 0,
          inStock: false,
          status: "unknown",
        });
      }
    }
  }

  return [...byCategory.entries()].map(([category, bucket]) => ({
    category,
    categoryStarred: favCategories.has(category),
    entries: [...bucket.values()].sort((a, b) => {
      if (a.food && b.food) {
        return compareGroups([a.food], [b.food], activeSort, language);
      }
      if (a.food) return -1;
      if (b.food) return 1;
      const labelA =
        (language === "th"
          ? a.favorite?.name_th || a.favorite?.name_en
          : a.favorite?.name_en || a.favorite?.name_th) || "";
      const labelB =
        (language === "th"
          ? b.favorite?.name_th || b.favorite?.name_en
          : b.favorite?.name_en || b.favorite?.name_th) || "";
      return labelA.localeCompare(labelB, language);
    }),
  }));
}
