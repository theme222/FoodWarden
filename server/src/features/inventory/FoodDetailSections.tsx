import { ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";
import { StatusAlert } from "@/components/status-alert";
import { Badge } from "@/components/ui/badge";
import { categoryLabel, foodName, words } from "@/i18n/words";
import { expiryLabel } from "@/lib/format";
import type { Food, Language } from "@/lib/types";
import { CAT_EMOJIS } from "./food-helpers";
import { foodStatus, relativeExpiryText } from "./inventory-selectors";

export function FoodMissingNotice({
  fridgeId,
  language,
}: {
  fridgeId: string;
  language: Language;
}) {
  const th = language === "th";
  const t = words[language];
  return (
    <section className="food-detail panel">
      <output className="sub">{t.itemMissing}</output>
      <div>
        <Link
          className="primary"
          to={"/fridges/" + encodeURIComponent(fridgeId)}
        >
          <ArrowLeft size={18} aria-hidden="true" />
          {th ? "กลับไปหน้ารายการอาหาร" : "Back to food list"}
        </Link>
      </div>
    </section>
  );
}

export function FoodDetailHeader({
  fridgeId,
  food,
  language,
  notice,
  error,
  onDismissError,
}: {
  fridgeId: string;
  food: Food;
  language: Language;
  notice: string | null;
  error: string | null;
  onDismissError: () => void;
}) {
  const th = language === "th";
  return (
    <>
      <div className="page-head">
        <div className="page-head-copy">
          <Link
            className="btn sm"
            to={"/fridges/" + encodeURIComponent(fridgeId)}
          >
            <ArrowLeft size={16} aria-hidden="true" />
            {th ? "กลับ" : "Back"}
          </Link>
          <h1>{foodName(food, language)}</h1>
        </div>
        <Badge variant="neutral">
          {CAT_EMOJIS[food.category] ?? "📦"}{" "}
          {categoryLabel(food.category, language) || "—"}
        </Badge>
      </div>

      {notice && (
        <output>
          <Badge variant="lime">{notice}</Badge>
        </output>
      )}
      {error && (
        <StatusAlert
          action={
            <button type="button" className="btn sm" onClick={onDismissError}>
              {th ? "ปิด" : "Dismiss"}
            </button>
          }
        >
          {error}
        </StatusAlert>
      )}
    </>
  );
}

export function FoodExpirySummary({
  food,
  groupSize,
  now,
  language,
}: {
  food: Food;
  groupSize: number;
  now: number;
  language: Language;
}) {
  const th = language === "th";
  const t = words[language];
  const status = foodStatus(food, now);
  const relText = relativeExpiryText(food, now, language);
  const advice = th
    ? food.adviceTh || food.adviceEn
    : food.adviceEn || food.adviceTh;

  return (
    <>
      <div className={`d-exp ${status}`}>
        <div>
          <strong>{relText}</strong>
          <p className="small">
            {t.expiry}: {expiryLabel(food.expiry, language)}
          </p>
        </div>
        <Badge variant={status === "unknown" ? "neutral" : status}>
          {t.duplicates}: {groupSize - 1}
        </Badge>
      </div>

      {advice && (
        <div className="subblock">
          <h3>{th ? "คำแนะนำการเก็บรักษา" : "Storage tip"}</h3>
          <p>{advice}</p>
        </div>
      )}
    </>
  );
}
