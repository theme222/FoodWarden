import { toast } from "sonner";
import { categories } from "@/i18n/words";
import type { Food } from "@/lib/types";
import { addDaysBangkok } from "./food-helpers";

export function inventoryEndpoint(fridgeId: string): string {
  return "/api/fridges/" + encodeURIComponent(fridgeId) + "/inventory";
}

const restoringIds = new Set<string>();

export async function restoreRemovedFood(
  fridgeId: string,
  food: Food,
  removedLabel: string,
  th: boolean,
  onChanged: () => void | Promise<void>,
): Promise<boolean> {
  const guardKey = `${fridgeId}:${food.id}`;
  if (restoringIds.has(guardKey)) return false;
  restoringIds.add(guardKey);

  try {
    const endpoint = inventoryEndpoint(fridgeId);
    const preferredName = (
      th
        ? food.nameTh || food.nameEn || removedLabel
        : food.nameEn || food.nameTh || removedLabel
    ).trim();
    const expiry = /^\d{4}-\d{2}-\d{2}$/.test(food.expiry)
      ? food.expiry
      : addDaysBangkok(7);
    const newId = crypto.randomUUID();

    const response = await fetch(endpoint, {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        item_id: newId,
        name: preferredName,
        estimated_expiry_date: expiry,
        category: Object.hasOwn(categories, food.category)
          ? food.category
          : "Other",
        jpeg_base64: null,
      }),
    });
    if (!response.ok) throw new Error("Undo failed");

    if (food.nameTh && food.nameEn && food.nameTh !== food.nameEn) {
      await fetch(`${endpoint}/${encodeURIComponent(newId)}`, {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name_th: food.nameTh,
          name_en: food.nameEn,
        }),
      }).catch(() => {});
    }

    await onChanged();
    toast.success(
      th ? `กู้คืน "${removedLabel}" แล้ว` : `Restored "${removedLabel}"`,
    );
    return true;
  } catch {
    toast.error(th ? "เลิกทำไม่สำเร็จ" : "Could not undo");
    return false;
  } finally {
    restoringIds.delete(guardKey);
  }
}
