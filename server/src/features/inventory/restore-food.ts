import { toast } from "sonner";
import { categories } from "@/i18n/words";
import type { Food } from "@/lib/types";

export function inventoryEndpoint(fridgeId: string): string {
  return "/api/fridges/" + encodeURIComponent(fridgeId) + "/inventory";
}

export function restoreRemovedFood(
  fridgeId: string,
  food: Food,
  removedLabel: string,
  th: boolean,
  onChanged: () => void,
) {
  void fetch(inventoryEndpoint(fridgeId), {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      item_id: crypto.randomUUID(),
      name: food.nameEn || food.nameTh || removedLabel,
      estimated_expiry_date: food.expiry,
      category: Object.hasOwn(categories, food.category)
        ? food.category
        : "Other",
      jpeg_base64: null,
    }),
  })
    .then((response) => {
      if (!response.ok) throw new Error("Undo failed");
      onChanged();
    })
    .catch(() => {
      toast.error(th ? "เลิกทำไม่สำเร็จ" : "Could not undo");
    });
}
