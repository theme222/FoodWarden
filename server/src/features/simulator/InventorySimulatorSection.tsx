import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CAT_EMOJIS } from "@/features/inventory/food-helpers";
import { categories, categoryLabel } from "@/i18n/words";
import type { Food, Language } from "@/lib/types";
import { InventoryCheckoutBar } from "./InventoryCheckoutBar";
import {
  dateOffsetIso,
  defaultExpiryDate,
  parseOptionalNumber,
} from "./simulator-helpers";
import { DEMO_FOOD_TEMPLATES } from "./simulator-presets";
import type { SimulatorSender } from "./useSimulatorSender";

export function InventorySimulatorSection({
  fridgeId,
  items,
  sender,
  th,
  language,
}: {
  fridgeId: string;
  items?: Food[] | null;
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

  function applyTemplate(template: (typeof DEMO_FOOD_TEMPLATES)[number]) {
    setNameTh(template.nameTh);
    setNameEn(template.nameEn);
    setCategory(template.category);
    setShelfLife(String(Math.max(0, template.daysOffset)));
    setExpiryDate(dateOffsetIso(template.daysOffset));
    setStorageTh(template.storageTh);
    setStorageEn(template.storageEn);
  }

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

  const quickDates = [
    { label: th ? "เมื่อวาน (-1)" : "Yesterday (-1)", days: -1 },
    { label: th ? "พรุ่งนี้ (+1)" : "Tomorrow (+1)", days: 1 },
    { label: th ? "+3 วัน" : "+3 days", days: 3 },
    { label: th ? "+7 วัน" : "+7 days", days: 7 },
  ];

  return (
    <section
      className="flex min-w-0 flex-col gap-3"
      aria-labelledby="sim-inventory-title"
    >
      <h3
        id="sim-inventory-title"
        className="m-0 text-sm font-bold text-foreground"
      >
        {th
          ? "จำลองกล้องเพิ่ม / นำอาหารออก (Check-In / Check-Out)"
          : "Camera Inventory Check-In / Check-Out"}
      </h3>
      <div className="flex flex-wrap gap-1.5">
        {DEMO_FOOD_TEMPLATES.map((tpl) => (
          <Button
            key={tpl.id}
            type="button"
            size="sm"
            variant="outline"
            onClick={() => applyTemplate(tpl)}
          >
            {CAT_EMOJIS[tpl.category] ?? "📦"} {th ? tpl.nameTh : tpl.nameEn}
          </Button>
        ))}
      </div>

      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => void submitCheckIn(event)}
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${formId}-name-th`}>
              {th ? "ชื่ออาหาร (ไทย)" : "Thai name (name_th)"}
            </Label>
            <Input
              id={`${formId}-name-th`}
              value={nameTh}
              onChange={(e) => setNameTh(e.target.value)}
              required
              maxLength={120}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${formId}-name-en`}>
              {th ? "ชื่ออาหาร (อังกฤษ)" : "English name (name_en)"}
            </Label>
            <Input
              id={`${formId}-name-en`}
              value={nameEn}
              onChange={(e) => setNameEn(e.target.value)}
              required
              maxLength={120}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${formId}-cat`}>
              {th ? "หมวดหมู่" : "Category"}
            </Label>
            <Select
              value={category}
              onValueChange={(next) => {
                if (next && Object.hasOwn(categories, next)) {
                  setCategory(next as keyof typeof categories);
                }
              }}
            >
              <SelectTrigger
                id={`${formId}-cat`}
                className="w-full justify-between"
              >
                <SelectValue>
                  {CAT_EMOJIS[category] ?? "📦"}{" "}
                  {categoryLabel(category, language)}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {Object.keys(categories).map((candidate) => (
                  <SelectItem key={candidate} value={candidate}>
                    {CAT_EMOJIS[candidate] ?? "📦"}{" "}
                    {categoryLabel(candidate, language)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${formId}-expiry`}>
              {th ? "วันหมดอายุ (expiry)" : "Expiry date"}
            </Label>
            <Input
              id={`${formId}-expiry`}
              type="date"
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              required
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {quickDates.map((d) => (
            <Button
              key={d.days}
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setExpiryDate(dateOffsetIso(d.days));
                setShelfLife(String(Math.max(0, d.days)));
              }}
            >
              {d.label}
            </Button>
          ))}
        </div>

        <details className="rounded-xl border border-border/80 bg-muted/30 p-3">
          <summary className="cursor-pointer text-xs font-semibold text-muted-foreground">
            {th
              ? "รายละเอียดเพิ่มเติม (ความมั่นใจ AI, คำแนะนำเก็บ)"
              : "More fields (shelf life, confidence, storage tips)"}
          </summary>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${formId}-days`}>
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
            <div className="flex flex-col gap-1.5">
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
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <Label htmlFor={`${formId}-storage-th`}>
                storage_recommendation_th
              </Label>
              <Input
                id={`${formId}-storage-th`}
                value={storageTh}
                onChange={(e) => setStorageTh(e.target.value)}
                maxLength={300}
              />
            </div>
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <Label htmlFor={`${formId}-storage-en`}>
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
        </details>

        <div>
          <Button type="submit" variant="primary" disabled={sender.busy}>
            {th ? "จำลองเพิ่มอาหาร (Check-In)" : "Simulate Check-In"}
          </Button>
        </div>
      </form>

      <InventoryCheckoutBar
        items={items}
        sender={sender}
        th={th}
        language={language}
      />
    </section>
  );
}
