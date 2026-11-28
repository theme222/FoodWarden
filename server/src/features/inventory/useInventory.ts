import { useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { useConfirm } from "@/components/confirmation";
import { lineAction, useFavorites } from "@/features/line/line-data";
import { foodName } from "@/i18n/words";
import type { Food, Language } from "@/lib/types";
import { useNow } from "@/lib/use-now";
import {
  buildFavoriteShelves,
  filterAndSortInventory,
  foodIdentityKey,
  summarizeInventory,
  type InventoryFilter,
  type InventorySort,
} from "./inventory-selectors";
import { restoreRemovedFood } from "./restore-food";

export function useInventory({
  fridgeId,
  items,
  language,
  onChanged,
}: {
  fridgeId: string;
  items: Food[];
  language: Language;
  onChanged: () => void;
}) {
  const th = language === "th";
  const now = useNow();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedFilter = searchParams.get("food");
  const filter: InventoryFilter =
    requestedFilter === "expired" ||
    requestedFilter === "soon" ||
    requestedFilter === "fresh"
      ? requestedFilter
      : "all";
  function setFilter(next: InventoryFilter) {
    setSearchParams(
      (params) => {
        const updated = new URLSearchParams(params);
        if (next === "all") updated.delete("food");
        else updated.set("food", next);
        return updated;
      },
      { replace: true },
    );
  }
  const [sort, setSort] = useState<InventorySort>("expiry");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const favorites = useFavorites(fridgeId);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [patch, setPatch] = useState({
    name_th: "",
    name_en: "",
    estimated_expiry_date: "",
    category: "",
  });
  const confirm = useConfirm();

  const favoriteCategories = new Set(favorites.data?.categories);
  const favoriteFoods = new Set(
    favorites.data?.items.map((item) =>
      foodIdentityKey(item.name_th, item.name_en, item.category),
    ),
  );

  const summaryCounts = summarizeInventory(items, now);
  const { visible, groups } = filterAndSortInventory(items, {
    search,
    category,
    filter,
    sort,
    favoritesOnly,
    favoriteCategories,
    favoriteFoodKeys: favoriteFoods,
    nowS: now,
    language,
  });

  const shelves = favoritesOnly
    ? buildFavoriteShelves(items, favorites.data, now)
    : [];
  const chosen = items.filter((food) => selected.has(food.id));
  const hasActiveFilters =
    Boolean(search.trim()) ||
    Boolean(category) ||
    filter !== "all" ||
    favoritesOnly;

  function resetFilters() {
    setSearch("");
    setCategory("");
    setFilter("all");
    setFavoritesOnly(false);
  }

  function toggleGroup(group: Food[]) {
    const all = group.every((food) => selected.has(food.id));
    setSelected((previous) => {
      const next = new Set(previous);
      for (const food of group) {
        if (all) next.delete(food.id);
        else next.add(food.id);
      }
      return next;
    });
  }

  async function mutateItems(
    method: "DELETE" | "PATCH",
    body?: Record<string, string>,
  ) {
    if (busy || !chosen.length) return;
    setBusy(true);
    const succeeded = new Set<string>();
    try {
      for (let start = 0; start < chosen.length; start += 5) {
        const batch = await Promise.allSettled(
          chosen.slice(start, start + 5).map(async (food) => {
            await lineAction(
              `/api/fridges/${encodeURIComponent(fridgeId)}/inventory/${encodeURIComponent(food.id)}`,
              method,
              body,
            );
            return food.id;
          }),
        );
        for (const result of batch) {
          if (result.status === "fulfilled") succeeded.add(result.value);
        }
      }
      setSelected(
        (previous) => new Set([...previous].filter((id) => !succeeded.has(id))),
      );
      onChanged();
      void favorites.mutate().catch(() => {});
      setEditing(false);
      if (succeeded.size === chosen.length) {
        toast.success(
          th
            ? `${method === "DELETE" ? "นำออก" : "อัปเดต"} ${succeeded.size} ชิ้นแล้ว`
            : `${succeeded.size} items ${method === "DELETE" ? "removed" : "updated"}`,
        );
      } else {
        toast.error(
          th
            ? `สำเร็จ ${succeeded.size} จาก ${chosen.length} ชิ้น กรุณาลองรายการที่เหลืออีกครั้ง`
            : `${succeeded.size} of ${chosen.length} succeeded. Retry remaining items.`,
        );
      }
    } finally {
      setBusy(false);
    }
  }

  async function takeOutSingle(food: Food) {
    if (busy) return;
    const label = foodName(food, language);
    if (
      !(await confirm(
        th ? `นำ "${label}" ออกจากตู้เย็น?` : `Take "${label}" out of the fridge?`,
        th ? "นำออก" : "Take out",
        "take",
      ))
    ) {
      return;
    }
    setBusy(true);
    try {
      await lineAction(
        `/api/fridges/${encodeURIComponent(fridgeId)}/inventory/${encodeURIComponent(food.id)}`,
        "DELETE",
      );
      onChanged();
      void favorites.mutate().catch(() => {});
      toast.success(th ? `นำ "${label}" ออกแล้ว` : `Took out "${label}"`, {
        duration: 6000,
        action: {
          label: th ? "เลิกทำ" : "Undo",
          onClick: () =>
            void restoreRemovedFood(fridgeId, food, label, th, onChanged),
        },
      });
    } catch {
      toast.error(th ? "นำออกไม่สำเร็จ ลองอีกครั้ง" : "Could not take out item");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (
      await confirm(
        th
          ? `นำอาหารที่เลือก ${chosen.length} ชิ้นออกจากตู้เย็น?`
          : `Remove ${chosen.length} selected pieces?`,
        th ? "นำออก" : "Take out",
        "take",
      )
    ) {
      await mutateItems("DELETE");
    }
  }

  async function edit(event: FormEvent) {
    event.preventDefault();
    const body = Object.fromEntries(
      Object.entries(patch)
        .filter(([, value]) => value.trim())
        .map(([key, value]) => [key, value.trim()]),
    );
    if (!Object.keys(body).length) {
      toast.error(th ? "กรอกอย่างน้อยหนึ่งช่อง" : "Change at least one field");
      return;
    }
    await mutateItems("PATCH", body);
  }

  return {
    th,
    now,
    fridgeId,
    items,
    language,
    search,
    setSearch,
    category,
    setCategory,
    filter,
    setFilter,
    sort,
    setSort,
    favoritesOnly,
    setFavoritesOnly,
    favorites,
    shelves,
    selecting,
    setSelecting,
    selected,
    setSelected,
    busy,
    editing,
    setEditing,
    patch,
    setPatch,
    summaryCounts,
    visible,
    groups,
    chosen,
    hasActiveFilters,
    resetFilters,
    toggleGroup,
    takeOutSingle,
    remove,
    edit,
  };
}

export type InventoryView = ReturnType<typeof useInventory>;
