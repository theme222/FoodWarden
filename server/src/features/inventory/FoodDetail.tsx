import { Pencil, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useConfirm } from "@/components/confirmation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { foodName, words } from "@/i18n/words";
import { apiErrorMessage, readApiError } from "@/lib/api";
import type { Food, Language } from "@/lib/types";
import { useAsyncActionLock } from "@/lib/use-async-action-lock";
import { useNow } from "@/lib/use-now";
import { foodGroups } from "./fefo";
import { isValidIsoDate, readFormString } from "./food-helpers";
import {
  FoodDetailHeader,
  FoodExpirySummary,
  FoodMissingNotice,
} from "./FoodDetailSections";
import { FoodEditForm, FoodMatchingCopies } from "./FoodEditForm";
import { FoodPhoto } from "./FoodPhoto";
import { inventoryEndpoint, restoreRemovedFood } from "./restore-food";

interface FoodDetailProps {
  itemId: string;
  items: Food[];
  fridgeId: string;
  language: Language;
  onChanged: () => unknown;
}

export function FoodDetail(props: FoodDetailProps) {
  return (
    <FoodDetailEditor
      key={JSON.stringify([props.fridgeId, props.itemId])}
      {...props}
    />
  );
}

function FoodDetailEditor({
  itemId,
  items,
  fridgeId,
  language,
  onChanged,
}: FoodDetailProps) {
  const th = language === "th";
  const t = words[language];
  const now = useNow();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const { busy, run } = useAsyncActionLock();
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const itemsRef = useRef(items);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  const confirm = useConfirm();
  const group = foodGroups(items).find((entries) =>
    entries.some((entry) => entry.id === itemId),
  );
  const food = group?.find((entry) => entry.id === itemId);

  if (!group || !food) {
    return <FoodMissingNotice fridgeId={fridgeId} language={language} />;
  }

  const targetFood = food;
  const itemUrl =
    inventoryEndpoint(fridgeId) + "/" + encodeURIComponent(targetFood.id);

  async function saveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const nameEn = readFormString(form, "name_en");
    const nameTh = readFormString(form, "name_th");
    const expiry = readFormString(form, "expiry");
    const category = readFormString(form, "category") || "Other";

    if (!isValidIsoDate(expiry)) {
      const message = th
        ? "วันหมดอายุไม่ถูกต้องตามปฏิทิน"
        : "Please enter a valid expiry date.";
      setError(message);
      return;
    }

    await run(async () => {
      setError(null);
      setNotice(null);
      try {
        const res = await fetch(itemUrl, {
          method: "PATCH",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...(nameEn ? { name_en: nameEn } : {}),
            ...(nameTh ? { name_th: nameTh } : {}),
            estimated_expiry_date: expiry,
            category,
          }),
        });
        if (!res.ok) throw await readApiError(res);
      } catch (err) {
        const message = apiErrorMessage(err, language, t.saveError);
        setError(message);
        toast.error(message);
        return;
      }

      try {
        await onChanged();
      } catch {
        /* PATCH already succeeded; ignore transient background refresh failure. */
      }
      setEditing(false);
      setNotice(t.itemUpdated);
      toast.success(t.itemUpdated);
    });
  }

  async function removeItem() {
    await run(async () => {
      if (!(await confirm(t.confirmDeleteFood, t.deleteFood, "take"))) return;
      if (!itemsRef.current.some((entry) => entry.id === targetFood.id)) {
        return;
      }
      setError(null);
      try {
        const res = await fetch(itemUrl, {
          method: "DELETE",
          credentials: "same-origin",
        });
        if (!res.ok) throw await readApiError(res);
        try {
          await onChanged();
        } catch {
          /* Deletion already succeeded. */
        }
        const removedLabel = foodName(targetFood, language);
        toast.success(
          th ? `นำ "${removedLabel}" ออกแล้ว` : `Took out "${removedLabel}"`,
          {
            duration: 6000,
            action: {
              label: th ? "เลิกทำ" : "Undo",
              onClick: () =>
                void restoreRemovedFood(
                  fridgeId,
                  targetFood,
                  removedLabel,
                  th,
                  async () => {
                    await onChanged();
                  },
                ),
            },
          },
        );
        void navigate("/fridges/" + encodeURIComponent(fridgeId), {
          replace: true,
        });
      } catch (err) {
        const message = apiErrorMessage(err, language);
        setError(message);
        toast.error(message);
      }
    });
  }

  return (
    <Card className="mx-auto w-full max-w-2xl">
      <FoodDetailHeader
        fridgeId={fridgeId}
        food={targetFood}
        language={language}
        notice={notice}
        error={error}
        onDismissError={() => setError(null)}
      />

      <FoodPhoto
        key={JSON.stringify([fridgeId, targetFood.id, targetFood.hasPhoto])}
        fridgeId={fridgeId}
        food={targetFood}
        language={language}
      />

      <FoodExpirySummary
        food={targetFood}
        groupSize={group.length}
        now={now}
        language={language}
      />

      <FoodMatchingCopies
        group={group}
        currentFoodId={targetFood.id}
        fridgeId={fridgeId}
        language={language}
      />

      <div className="flex flex-wrap items-center gap-2.5">
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={() => {
            setEditing((prev) => !prev);
            setError(null);
          }}
        >
          {editing ? (
            <X size={17} aria-hidden="true" />
          ) : (
            <Pencil size={17} aria-hidden="true" />
          )}
          {editing ? t.cancel : t.editFood}
        </Button>
        <Button
          type="button"
          variant="take"
          disabled={busy}
          onClick={() => void removeItem()}
        >
          <Trash2 size={17} aria-hidden="true" />
          {t.deleteFood}
        </Button>
      </div>

      {editing && (
        <FoodEditForm
          key={targetFood.id}
          food={targetFood}
          language={language}
          busy={busy}
          onSave={(event) => void saveEdit(event)}
        />
      )}
    </Card>
  );
}
