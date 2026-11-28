import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { categories, categoryLabel } from "@/i18n/words";
import type { InventoryView } from "./useInventory";

export function BulkEditSheet({ view }: { view: InventoryView }) {
  const {
    th,
    language,
    busy,
    editing,
    setEditing,
    patch,
    setPatch,
    chosen,
    edit,
  } = view;
  return (
    <Dialog open={editing} onOpenChange={setEditing}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {th
              ? `แก้ไขอาหาร ${chosen.length} ชิ้น`
              : `Edit ${chosen.length} pieces`}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={(event) => void edit(event)} className="add-form">
          <p className="sub">
            {th
              ? "กรอกเฉพาะข้อมูลที่ต้องการเปลี่ยน ช่องที่เว้นว่างจะคงค่าเดิม"
              : "Fill in only what should change. Leave a field empty to keep its value."}
          </p>
          <fieldset disabled={busy}>
            {(["name_th", "name_en", "estimated_expiry_date"] as const).map(
              (key) => (
                <label key={key}>
                  {key === "name_th"
                    ? th
                      ? "ชื่อไทย"
                      : "Thai name"
                    : key === "name_en"
                      ? th
                        ? "ชื่ออังกฤษ"
                        : "English name"
                      : th
                        ? "วันหมดอายุ"
                        : "Expiry date"}
                  <input
                    type={key === "estimated_expiry_date" ? "date" : "text"}
                    value={patch[key]}
                    maxLength={120}
                    onChange={(e) =>
                      setPatch({ ...patch, [key]: e.target.value })
                    }
                  />
                </label>
              ),
            )}
            <label>
              {th ? "หมวดอาหาร" : "Food type"}
              <select
                value={patch.category}
                onChange={(e) =>
                  setPatch({ ...patch, category: e.target.value })
                }
              >
                <option value="">{th ? "คงเดิม" : "Keep as is"}</option>
                {Object.keys(categories).map((value) => (
                  <option key={value} value={value}>
                    {categoryLabel(value, language)}
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" className="primary">
              {busy ? (th ? "กำลังบันทึก…" : "Saving…") : th ? "บันทึก" : "Save"}
            </button>
          </fieldset>
        </form>
      </DialogContent>
    </Dialog>
  );
}
