import { useState } from "react";
import type { FormEvent } from "react";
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
    <section className="sim-panel" aria-labelledby="sim-inventory-title">
      <h3 id="sim-inventory-title">
        {th
          ? "4. จำลองกล้องเพิ่ม/นำอาหารออก (Camera Check-In / Check-Out)"
          : "4. Camera Inventory Check-In / Check-Out"}
      </h3>
      <form onSubmit={(event) => void submitCheckIn(event)}>
        <div className="sim-grid">
          <label>
            name_th
            <input
              value={nameTh}
              onChange={(e) => setNameTh(e.target.value)}
              required
              maxLength={120}
            />
          </label>
          <label>
            name_en
            <input
              value={nameEn}
              onChange={(e) => setNameEn(e.target.value)}
              required
              maxLength={120}
            />
          </label>
          <label>
            category
            <select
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
          </label>
          <label>
            estimated_shelf_life_days
            <input
              type="number"
              step="1"
              min="0"
              max="3650"
              value={shelfLife}
              onChange={(e) => setShelfLife(e.target.value)}
              required
            />
          </label>
          <label>
            estimated_expiry_date
            <input
              type="date"
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              required
            />
          </label>
          <label>
            confidence (0–1)
            <input
              type="number"
              step="0.01"
              min="0"
              max="1"
              value={confidence}
              onChange={(e) => setConfidence(e.target.value)}
              required
            />
          </label>
          <label>
            storage_recommendation_th
            <input
              value={storageTh}
              onChange={(e) => setStorageTh(e.target.value)}
              maxLength={300}
            />
          </label>
          <label>
            storage_recommendation_en
            <input
              value={storageEn}
              onChange={(e) => setStorageEn(e.target.value)}
              maxLength={300}
            />
          </label>
        </div>
        <div className="form-actions">
          <button type="submit" className="primary" disabled={sender.busy}>
            {th ? "จำลองเพิ่มอาหาร (Check-In)" : "Simulate Check-In"}
          </button>
        </div>
      </form>
      <form
        className="sim-checkout-form"
        onSubmit={(event) => void submitCheckOut(event)}
      >
        <div className="sim-grid">
          <label>
            checkout item_id
            <input
              value={checkoutItemId}
              onChange={(e) => setCheckoutItemId(e.target.value)}
              placeholder="item_..."
            />
          </label>
        </div>
        <div className="form-actions">
          <button type="submit" className="secondary" disabled={sender.busy}>
            {th ? "จำลองนำอาหารออก (Check-Out)" : "Simulate Check-Out"}
          </button>
        </div>
      </form>
    </section>
  );
}
