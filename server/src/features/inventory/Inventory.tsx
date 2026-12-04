import { Pencil, Plus, RotateCcw, Trash2 } from "lucide-react";
import { useId, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { Checkbox } from "@/components/ui/checkbox";
import { categoryLabel, foodName } from "@/i18n/words";
import { expiryLabel } from "@/lib/format";
import type { Food } from "@/lib/types";
import { cn } from "@/lib/utils";
import { BulkEditSheet } from "./BulkEditSheet";
import { FavoritesShelves } from "./FavoritesShelves";
import { FavoriteToggle } from "./FavoriteToggle";
import { CAT_EMOJIS } from "./food-helpers";
import { FridgeFavorites } from "./FridgeFavorites";
import { foodStatus, relativeExpiryText } from "./inventory-selectors";
import { InventoryToolbar } from "./InventoryControls";
import { InventoryRow } from "./InventoryRow";
import { useInventory, type InventoryView } from "./useInventory";

function FoodGroupRow({ group, view }: { group: Food[]; view: InventoryView }) {
  const {
    th,
    now,
    fridgeId,
    language,
    selecting,
    selected,
    busy,
    toggleGroup,
    takeOutSingle,
  } = view;
  const food = group[0]!;
  const state = foodStatus(food, now);
  const selectionId = useId();
  const isSelected = group.every((item) => selected.has(item.id));
  const detailUrl = `/fridges/${encodeURIComponent(fridgeId)}/food/${encodeURIComponent(food.id)}`;
  const relText = relativeExpiryText(food, now, language);
  const name = foodName(food, language);
  const quantity = group.length;

  return (
    <InventoryRow
      name={name}
      category={categoryLabel(food.category, language)}
      emoji={CAT_EMOJIS[food.category] ?? "📦"}
      quantity={quantity}
      status={state === "unknown" ? "neutral" : state}
      statusLabel={relText}
      expiry={food.expiry ? expiryLabel(food.expiry, language) : ""}
      href={selecting ? undefined : detailUrl}
      onToggleSelect={selecting ? () => toggleGroup(group) : undefined}
      photoUrl={
        food.hasPhoto
          ? `/api/fridges/${encodeURIComponent(fridgeId)}/inventory/${encodeURIComponent(food.id)}/photo`
          : undefined
      }
      selected={selecting && isSelected}
      selection={
        selecting && (
          <label
            htmlFor={selectionId}
            className="grid size-11 shrink-0 cursor-pointer place-items-center"
          >
            <Checkbox
              id={selectionId}
              checked={isSelected}
              onCheckedChange={() => toggleGroup(group)}
              aria-label={(th ? "เลือก " : "Select ") + name}
            />
          </label>
        )
      }
      actions={
        !selecting && (
          <>
            <FavoriteToggle
              food={food}
              fridgeId={fridgeId}
              language={language}
            />
            <Button
              variant="ghost"
              size="icon"
              className="size-11"
              disabled={busy}
              aria-label={(th ? "นำออก: " : "Take out: ") + name}
              onClick={() => void takeOutSingle(food)}
            >
              <Trash2 aria-hidden="true" />
            </Button>
          </>
        )
      }
    />
  );
}

function EmptyInventory({ view }: { view: InventoryView }) {
  const { th, fridgeId, items, hasActiveFilters, resetFilters } = view;
  const filteredEmpty = items.length > 0 && hasActiveFilters;
  const heading = filteredEmpty
    ? th
      ? "ไม่มีอาหารตรงกับตัวกรอง"
      : "No food matches these filters"
    : th
      ? "ตู้เย็นยังว่างอยู่"
      : "Your fridge is empty";

  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border bg-card/60 px-4 py-10 text-center">
      <h3 className="m-0 text-base font-semibold text-foreground">{heading}</h3>
      {filteredEmpty ? (
        <Button type="button" variant="primary" onClick={resetFilters}>
          <RotateCcw size={17} aria-hidden="true" />
          {th ? "ล้างตัวกรอง" : "Reset filters"}
        </Button>
      ) : (
        <Link
          className={buttonVariants({ variant: "primary" })}
          to={`/fridges/${encodeURIComponent(fridgeId)}/add`}
        >
          <Plus size={17} aria-hidden="true" />
          {th ? "เพิ่มอาหาร" : "Add food"}
        </Link>
      )}
    </div>
  );
}

function InventoryContents({ view }: { view: InventoryView }) {
  const {
    th,
    selecting,
    setSelected,
    visible,
    groups,
    favoritesOnly,
    search,
    shelves,
  } = view;
  const showShelves =
    favoritesOnly && !selecting && !search.trim() && shelves.length > 0;

  return (
    <>
      {selecting && (
        <div>
          <Button
            type="button"
            variant="outline"
            onClick={() => setSelected(new Set(visible.map((food) => food.id)))}
          >
            {th ? "เลือกอาหารที่แสดงทั้งหมด" : "Select all visible food"}
          </Button>
        </div>
      )}
      {showShelves ? (
        <FavoritesShelves view={view} />
      ) : !groups.length ? (
        <EmptyInventory view={view} />
      ) : (
        <ul className="@container divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
          {groups.map((group) => (
            <FoodGroupRow key={group[0]!.id} group={group} view={view} />
          ))}
        </ul>
      )}
      {favoritesOnly && (
        <FridgeFavorites fridgeId={view.fridgeId} language={view.language} />
      )}
    </>
  );
}

function InventorySelection({
  view,
  searchFocused,
}: {
  view: InventoryView;
  searchFocused: boolean;
}) {
  const { th, selecting, busy, editing, setEditing, setPatch, chosen, remove } =
    view;
  if (!chosen.length || !selecting) return null;
  return (
    <section
      className={cn(
        "z-30 mx-auto flex w-full max-w-xl flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card/95 p-3 shadow-lg backdrop-blur-md",
        !searchFocused &&
          "sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom,0px))] md:bottom-5",
      )}
      aria-label={th ? "จัดการอาหารที่เลือก" : "Selected food actions"}
    >
      <strong className="px-1 text-sm font-semibold whitespace-nowrap text-foreground">
        {th ? `เลือก ${chosen.length} ชิ้น` : `${chosen.length} selected`}
      </strong>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={busy}
          onClick={() => {
            if (!editing) {
              setPatch({
                name_th: "",
                name_en: "",
                estimated_expiry_date: "",
                category: "",
              });
            }
            setEditing(true);
          }}
        >
          <Pencil size={16} aria-hidden="true" />
          {th ? "แก้ไข" : "Edit"}
        </Button>
        <Button
          type="button"
          variant="take"
          size="sm"
          disabled={busy}
          onClick={() => void remove()}
        >
          <Trash2 size={16} aria-hidden="true" />
          {th ? "นำออก" : "Take out"}
        </Button>
      </div>
    </section>
  );
}

export function Inventory(props: Parameters<typeof useInventory>[0]) {
  const view = useInventory(props);
  const [searchFocused, setSearchFocused] = useState(false);
  return (
    <>
      <section
        id="inventory"
        className="flex scroll-mt-20 flex-col gap-3"
        aria-labelledby="food-title"
      >
        <InventoryToolbar view={view} onSearchFocusChange={setSearchFocused} />
        <InventoryContents view={view} />
      </section>
      <InventorySelection view={view} searchFocused={searchFocused} />
      <BulkEditSheet view={view} />
    </>
  );
}
