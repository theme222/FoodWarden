import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { categories, categoryLabel } from "@/i18n/words";
import type { Language } from "@/lib/types";
import { defaultExpiryDate, parseOptionalNumber } from "./simulator-helpers";
import type { SimulatorSender } from "./useSimulatorSender";

export function InventorySimulatorSection({
  fridgeId,
  sender,
  th,
  language,
}: {
  fridgeId: string;
  sender: SimulatorSender;
  th: boolean;
  language: Language;
}) {
  const formId = useId();
  const [nameTh, setNameTh] = useState("นมสดพาสเจอร์ไรส์");
  const [nameEn, setNameEn] = useState("Pasteurized Milk");
  const [category, setCategory] = useState<keyof typeof categories>("Dairy");
  const [shelfLife, setShelfLife] = useState("3");
  const [expiryDate, setExpiryDate] = useState(defaultExpiryDate);
  const [storageTh, setStorageTh] = useState("แช่ช่องเย็น 2-4°C");
  const [storageEn, setStorageEn] = useState("Keep refrigerated at 2-4°C");
  const [confidence, setConfidence] = useState("0.96");
  const [checkoutItemId, setCheckoutItemId] = useState("");

  async function submitCheckIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsedDays = parseOptionalNumber(shelfLife);
    const parsedConfidence = parseOptionalNumber(confidence);
    if (
      parsedDays === null ||
      parsedDays === "invalid" ||
      !Number.isSafeInteger(parsedDays) ||
      parsedDays < 0 ||
      parsedConfidence === null ||
      parsedConfidence === "invalid" ||
      parsedConfidence < 0 ||
      parsedConfidence > 1
    ) {
      sender.reportInvalid(
        th ? "ค่าวันที่หรือ confidence ไม่ถูกต้อง" : "Invalid check-in values.",
      );
      return;
    }
    await sender.send(
      "/api/inventory/checkin",
      {
        name_th: nameTh.trim(),
        name_en: nameEn.trim(),
        category,
        category_th: categories[category],
        estimated_shelf_life_days: parsedDays,
        estimated_expiry_date: expiryDate,
        storage_recommendation_th: storageTh.trim(),
        storage_recommendation_en: storageEn.trim(),
        image_storage_path: `/storage/food_crops/${fridgeId}/sim_${crypto.randomUUID()}.jpg`,
        confidence: parsedConfidence,
      },
      { "Idempotency-Key": crypto.randomUUID() },
    );
  }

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
    <section
      className="flex min-w-0 flex-col gap-3 rounded-xl border border-border/80 bg-muted/35 p-4"
      aria-labelledby="sim-inventory-title"
    >
      <h3
        id="sim-inventory-title"
        className="m-0 text-sm font-bold text-foreground"
      >
        {th
          ? "4. จำลองกล้องเพิ่ม/นำอาหารออก (Camera Check-In / Check-Out)"
          : "4. Camera Inventory Check-In / Check-Out"}
      </h3>
      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => void submitCheckIn(event)}
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${formId}-name-th`}>name_th</Label>
            <Input
              id={`${formId}-name-th`}
              value={nameTh}
              onChange={(e) => setNameTh(e.target.value)}
              required
              maxLength={120}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${formId}-name-en`}>name_en</Label>
            <Input
              id={`${formId}-name-en`}
              value={nameEn}
              onChange={(e) => setNameEn(e.target.value)}
              required
              maxLength={120}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${formId}-cat`}>category</Label>
            <select
              id={`${formId}-cat`}
              className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm font-normal text-foreground shadow-xs outline-none focus-visible:outline-2 focus-visible:outline-ring max-md:h-11"
              value={category}
              onChange={(e) =>
                setCategory(e.target.value as keyof typeof categories)
              }
            >
              {Object.keys(categories).map((candidate) => (
                <option key={candidate} value={candidate}>
                  {categoryLabel(candidate, language)}
                </option>
              ))}
            </select>
          </div>
          <div className="flex min-w-0 flex-col gap-1.5">
            <Label htmlFor={`${formId}-days`} className="break-all">
              estimated_shelf_life_days
            </Label>
            <Input
              id={`${formId}-days`}
              type="number"
              step="1"
              min="0"
              max="3650"
              value={shelfLife}
              onChange={(e) => setShelfLife(e.target.value)}
              required
            />
          </div>
          <div className="flex min-w-0 flex-col gap-1.5">
            <Label htmlFor={`${formId}-expiry`} className="break-all">
              estimated_expiry_date
            </Label>
            <Input
              id={`${formId}-expiry`}
              type="date"
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              required
            />
          </div>
          <div className="flex min-w-0 flex-col gap-1.5">
            <Label htmlFor={`${formId}-conf`}>confidence (0–1)</Label>
            <Input
              id={`${formId}-conf`}
              type="number"
              step="0.01"
              min="0"
              max="1"
              value={confidence}
              onChange={(e) => setConfidence(e.target.value)}
              required
            />
          </div>
          <div className="flex min-w-0 flex-col gap-1.5 sm:col-span-2 lg:col-span-3">
            <Label htmlFor={`${formId}-storage-th`} className="break-all">
              storage_recommendation_th
            </Label>
            <Input
              id={`${formId}-storage-th`}
              value={storageTh}
              onChange={(e) => setStorageTh(e.target.value)}
              maxLength={300}
            />
          </div>
          <div className="flex min-w-0 flex-col gap-1.5 sm:col-span-2 lg:col-span-3">
            <Label htmlFor={`${formId}-storage-en`} className="break-all">
              storage_recommendation_en
            </Label>
            <Input
              id={`${formId}-storage-en`}
              value={storageEn}
              onChange={(e) => setStorageEn(e.target.value)}
              maxLength={300}
            />
          </div>
        </div>
        <div>
          <Button type="submit" variant="primary" disabled={sender.busy}>
            {th ? "จำลองเพิ่มอาหาร (Check-In)" : "Simulate Check-In"}
          </Button>
        </div>
      </form>
      <form
        className="flex flex-col gap-3 border-t border-border pt-3 sm:flex-row sm:items-end"
        onSubmit={(event) => void submitCheckOut(event)}
      >
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <Label htmlFor={`${formId}-checkout`}>checkout item_id</Label>
          <Input
            id={`${formId}-checkout`}
            value={checkoutItemId}
            onChange={(e) => setCheckoutItemId(e.target.value)}
            placeholder="item_..."
          />
        </div>
        <Button type="submit" variant="secondary" disabled={sender.busy}>
          {th ? "จำลองนำอาหารออก (Check-Out)" : "Simulate Check-Out"}
        </Button>
      </form>
    </section>
  );
}
