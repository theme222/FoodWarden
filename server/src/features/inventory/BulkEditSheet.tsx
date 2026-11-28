import { useId } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  const formId = useId();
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
        <form
          onSubmit={(event) => void edit(event)}
          className="flex flex-col gap-3"
        >
          <p className="m-0 text-sm text-muted-foreground">
            {th
              ? "กรอกเฉพาะข้อมูลที่ต้องการเปลี่ยน ช่องที่เว้นว่างจะคงค่าเดิม"
              : "Fill in only what should change. Leave a field empty to keep its value."}
          </p>
          <fieldset
            disabled={busy}
            className="m-0 flex flex-col gap-3 border-0 p-0"
          >
            {(["name_th", "name_en", "estimated_expiry_date"] as const).map(
              (key) => {
                const fieldId = `${formId}-${key}`;
                return (
                  <div key={key} className="flex flex-col gap-1.5">
                    <Label htmlFor={fieldId}>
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
                    </Label>
                    <Input
                      id={fieldId}
                      type={key === "estimated_expiry_date" ? "date" : "text"}
                      value={patch[key]}
                      maxLength={120}
                      onChange={(e) =>
                        setPatch({ ...patch, [key]: e.target.value })
                      }
                    />
                  </div>
                );
              },
            )}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${formId}-category`}>
                {th ? "หมวดอาหาร" : "Food type"}
              </Label>
              <select
                id={`${formId}-category`}
                className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm font-normal text-foreground shadow-xs outline-none focus-visible:outline-2 focus-visible:outline-ring max-md:h-11"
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
            </div>
            <div className="pt-1">
              <Button type="submit" variant="primary" className="w-full">
                {busy ? (th ? "กำลังบันทึก…" : "Saving…") : th ? "บันทึก" : "Save"}
              </Button>
            </div>
          </fieldset>
        </form>
      </DialogContent>
    </Dialog>
  );
}
