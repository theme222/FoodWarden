import { Plus, Search, SlidersHorizontal, Square, Star } from "lucide-react";
import { Link } from "react-router-dom";
import { Input } from "@/components/ui/input";
import { categories, categoryLabel, words } from "@/i18n/words";
import type { InventoryFilter, InventorySort } from "./inventory-selectors";
import type { InventoryView } from "./useInventory";

function InventorySummary({ view }: { view: InventoryView }) {
  const { th, language, summaryCounts, filter, setFilter } = view;
  const summary: Array<[InventoryFilter, string, number]> = [
    ["all", th ? "ทั้งหมด" : "All", summaryCounts.total],
    ["fresh", th ? "ยังสด" : "Fresh", summaryCounts.fresh],
    ["soon", words[language].expiringSoon, summaryCounts.soon],
    ["expired", th ? "หมดอายุ" : "Expired", summaryCounts.expired],
  ];

  return (
    <div className="inventory-summary">
      {summary.map(([key, label, count]) => (
        <button
          type="button"
          key={key}
          className={`stock-stat stock-${key}${count > 0 ? "has-items" : ""}`}
          aria-pressed={filter === key}
          onClick={() => setFilter(key)}
        >
          <span>{label}</span>
          <strong className="num">{count}</strong>
        </button>
      ))}
    </div>
  );
}

function InventoryFilters({ view }: { view: InventoryView }) {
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
  return (
    <div className="flex flex-col gap-2.5">
      <label className="search-pill">
        <Search size={19} aria-hidden="true" />
        <span className="sr-only">{th ? "ค้นหาอาหาร" : "Search food"}</span>
        <Input
          type="search"
          className="min-h-0 border-0 bg-transparent px-0 py-0 shadow-none focus-visible:outline-none"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={th ? "ค้นหาอาหาร…" : "Search food…"}
        />
      </label>
      <div className="filters">
        <label>
          <span className="sr-only">{th ? "หมวดอาหาร" : "Food type"}</span>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="">{th ? "ทุกหมวด" : "All types"}</option>
            {Object.keys(categories).map((value) => (
              <option key={value} value={value}>
                {categoryLabel(value, language)}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="chip fav-chip"
          aria-pressed={favoritesOnly}
          onClick={() => setFavoritesOnly(!favoritesOnly)}
        >
          <Star
            size={16}
            fill={favoritesOnly ? "currentColor" : "none"}
            aria-hidden="true"
          />
          {th ? "ของโปรด" : "Favorites"}
        </button>
        <label className="flex items-center gap-1.5">
          <SlidersHorizontal size={17} aria-hidden="true" />
          <span className="sr-only">{th ? "เรียงลำดับ" : "Sort"}</span>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as InventorySort)}
          >
            <option value="expiry">
              {th ? "หมดอายุก่อน → หลัง" : "Expired → fresh"}
            </option>
            <option value="fresh">
              {th ? "หมดอายุหลัง → ก่อน" : "Fresh → expired"}
            </option>
            <option value="name">{th ? "เรียงตามชื่อ" : "Name A–Z"}</option>
          </select>
        </label>
      </div>
    </div>
  );
}

export function InventoryToolbar({ view }: { view: InventoryView }) {
  const {
    th,
    fridgeId,
    selecting,
    setSelecting,
    setSelected,
    items,
    favoritesOnly,
    setFavoritesOnly,
    favorites,
  } = view;
  const hasSavedFavorites = Boolean(
    favorites.data?.items.length || favorites.data?.categories.length,
  );
  return (
    <>
      <div className="page-head">
        <div className="page-head-copy">
          <h2 id="food-title" tabIndex={-1} className="inv-title">
            {th ? "อาหารในตู้เย็น" : "Food in the fridge"}
          </h2>
        </div>
        <div className="inv-acts">
          {items.length > 0 && (
            <button
              type="button"
              className="btn"
              onClick={() => {
                setSelecting(!selecting);
                setSelected(new Set());
              }}
            >
              {!selecting && <Square size={18} aria-hidden="true" />}
              {selecting ? (th ? "เสร็จ" : "Done") : th ? "เลือก" : "Select"}
            </button>
          )}
          <Link
            className="primary"
            to={`/fridges/${encodeURIComponent(fridgeId)}/food/add`}
          >
            <Plus size={18} aria-hidden="true" />
            {th ? "เพิ่มอาหาร" : "Add food"}
          </Link>
        </div>
      </div>
      {items.length > 0 ? (
        <>
          <InventorySummary view={view} />
          <InventoryFilters view={view} />
        </>
      ) : (
        (favoritesOnly || hasSavedFavorites) && (
          <div className="filters">
            <button
              type="button"
              className="chip fav-chip"
              aria-pressed={favoritesOnly}
              onClick={() => setFavoritesOnly(!favoritesOnly)}
            >
              <Star
                size={16}
                fill={favoritesOnly ? "currentColor" : "none"}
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
