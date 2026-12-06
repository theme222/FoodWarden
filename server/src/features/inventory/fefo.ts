import type { Food } from "@/lib/types";

function normalizeFoodName(name: string): string {
  return name.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
}

export function foodGroups(items: Food[]): Food[][] {
  const thaiAliases = new Map<string, Set<string>>();
  for (const item of items) {
    const nameEn = normalizeFoodName(item.nameEn);
    const nameTh = normalizeFoodName(item.nameTh);
    if (!nameTh || !nameEn || nameTh === nameEn) continue;
    const key = JSON.stringify([nameTh, item.expiry, item.category]);
    const matches = thaiAliases.get(key) ?? new Set<string>();
    matches.add(nameEn);
    thaiAliases.set(key, matches);
  }

  const groups = new Map<string, Food[]>();
  for (const item of items) {
    const englishName = normalizeFoodName(item.nameEn);
    const thaiName = normalizeFoodName(item.nameTh);
    const aliases = thaiAliases.get(
      JSON.stringify([thaiName, item.expiry, item.category]),
    );
    const matchedName =
      (!englishName || englishName === thaiName) && aliases?.size === 1
        ? aliases.values().next().value
        : undefined;
    const name = matchedName ?? (englishName || thaiName);
    const key = JSON.stringify([name || item.id, item.expiry, item.category]);
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  return [...groups.values()].sort((a, b) =>
    (a[0]?.expiry || "9999-99-99").localeCompare(b[0]?.expiry || "9999-99-99"),
  );
}
