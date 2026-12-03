import { toast } from "sonner";
import type { Food } from "@/lib/types";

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
    const endpoint = `${inventoryEndpoint(fridgeId)}/${encodeURIComponent(food.id)}/restore`;
    const response = await fetch(endpoint, {
      method: "POST",
      credentials: "same-origin",
    });
    if (!response.ok) throw new Error("Undo failed");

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
