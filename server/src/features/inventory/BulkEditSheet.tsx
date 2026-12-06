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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
    <Dialog
      open={editing && chosen.length > 0}
      onOpenChange={(open) => {
        if (!busy) setEditing(open);
      }}
    >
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
              <Select
                value={patch.category || "__keep__"}
                onValueChange={(next) =>
                  setPatch({
                    ...patch,
                    category: !next || next === "__keep__" ? "" : next,
                  })
                }
              >
                <SelectTrigger
                  id={`${formId}-category`}
                  aria-label={th ? "หมวดอาหาร" : "Food type"}
                  className="w-full justify-between"
                >
                  <SelectValue>
                    {patch.category
                      ? categoryLabel(patch.category, language)
                      : th
                        ? "คงเดิม"
                        : "Keep as is"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__keep__">
                    {th ? "คงเดิม" : "Keep as is"}
                  </SelectItem>
                  {Object.keys(categories).map((value) => (
                    <SelectItem key={value} value={value}>
                      {categoryLabel(value, language)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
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
