import { LogOut } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { foodName } from "@/i18n/words";
import type { Food, Language } from "@/lib/types";
import type { SimulatorSender } from "./useSimulatorSender";

export function InventoryCheckoutBar({
  items,
  sender,
  th,
  language,
}: {
  items?: Food[] | null;
  sender: SimulatorSender;
  th: boolean;
  language: Language;
}) {
  const fieldId = useId();
  const [checkoutItemId, setCheckoutItemId] = useState("");

  async function submitCheckOut(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = checkoutItemId.trim();
    if (!trimmed) {
      sender.reportInvalid(
        th ? "กรุณาระบุ item_id ที่ต้องการนำออก" : "Enter an item_id to check out.",
      );
      return;
    }
    await sender.send("/api/inventory/checkout", { item_id: trimmed });
  }

  return (
    <div className="flex flex-col gap-2 border-t border-border pt-3">
      <div className="text-xs font-semibold text-muted-foreground">
        {th
          ? "นำอาหารออกด่วน (Check-Out จากตู้จริง)"
          : "Quick Check-Out from current fridge"}
      </div>
      {items && items.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {items.slice(0, 6).map((item) => (
            <Button
              key={item.id}
              type="button"
              size="sm"
              variant="outline"
              disabled={sender.busy}
              onClick={() =>
                void sender.send("/api/inventory/checkout", {
                  item_id: item.id,
                })
              }
            >
              <LogOut size={13} aria-hidden="true" />
              {foodName(item, language)}
            </Button>
          ))}
        </div>
      )}
      <form
        className="flex flex-col gap-2 sm:flex-row sm:items-end"
        onSubmit={(event) => void submitCheckOut(event)}
      >
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <Label htmlFor={fieldId}>checkout item_id</Label>
          <Input
            id={fieldId}
            value={checkoutItemId}
            onChange={(e) => setCheckoutItemId(e.target.value)}
            placeholder="item_..."
          />
        </div>
        <Button type="submit" variant="secondary" disabled={sender.busy}>
          {th ? "จำลองนำอาหารออก (Check-Out)" : "Simulate Check-Out"}
        </Button>
      </form>
    </div>
  );
}
