import { Camera } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { StatusAlert } from "@/components/status-alert";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { categories, words } from "@/i18n/words";
import { expiryLabel } from "@/lib/format";
import type { Language } from "@/lib/types";
import { cn } from "@/lib/utils";
import { AddFoodCaptureStep } from "./AddFoodCaptureStep";
import { AddFoodCategoryField, AddFoodPhotoField } from "./AddFoodFields";
import { addDaysBangkok, isValidIsoDate, prepareJpeg } from "./food-helpers";
import { inventoryEndpoint } from "./restore-food";

interface AiDraftMeta {
  nameTh: string;
  nameEn: string;
  storageTh: string;
  storageEn: string;
}

interface StoredAddDraft {
  step: "capture" | "review";
  name: string;
  expiry: string;
  category: string;
}

function addDraftKey(fridgeId: string): string {
  return `foodwarden_add_draft:${fridgeId}`;
}

function readStoredAddDraft(fridgeId: string): StoredAddDraft | null {
  try {
    const raw = sessionStorage.getItem(addDraftKey(fridgeId));
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed))
      return null;
    const record = parsed as Record<string, unknown>;
    return {
      step: record.step === "review" ? "review" : "capture",
      name: typeof record.name === "string" ? record.name : "",
      expiry:
        typeof record.expiry === "string" && isValidIsoDate(record.expiry)
          ? record.expiry
          : addDaysBangkok(7),
      category:
        typeof record.category === "string" &&
        Object.hasOwn(categories, record.category)
          ? record.category
          : "Other",
    };
  } catch {
    return null;
  }
}

export function AddFood({
  fridgeId,
  language,
  onAdded,
  preparePhoto = prepareJpeg,
}: {
  fridgeId: string;
  language: Language;
  onAdded: () => void;
  preparePhoto?: (file: File) => Promise<string>;
}) {
  const th = language === "th";
  const t = words[language];
  const navigate = useNavigate();
  const formId = useId();
  const [defaultExpiry] = useState(() => addDaysBangkok(7));
  const [initialDraft] = useState(() => readStoredAddDraft(fridgeId));
  const [step, setStep] = useState<"capture" | "review">(
    () => initialDraft?.step ?? "capture",
  );
  const [name, setName] = useState(() => initialDraft?.name ?? "");
  const [expiry, setExpiry] = useState(
    () => initialDraft?.expiry ?? defaultExpiry,
  );
  const [category, setCategory] = useState(
    () => initialDraft?.category ?? "Other",
  );
  const [photo, setPhoto] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [aiDraft, setAiDraft] = useState<AiDraftMeta | null>(null);
  const [error, setError] = useState<
    "name" | "expiry" | "photo" | "save" | null
  >(null);
  const [saving, setSaving] = useState(false);
  const photoSeq = useRef(0);
  const analyzeAbortRef = useRef<AbortController | null>(null);
  const attempt = useRef<{ payload: string; id: string } | null>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const expiryInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      analyzeAbortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    try {
      const hasDraft = Boolean(
        name.trim() ||
        step === "review" ||
        category !== "Other" ||
        expiry !== defaultExpiry ||
        photo,
      );
      if (hasDraft) {
        sessionStorage.setItem(
          addDraftKey(fridgeId),
          JSON.stringify({ step, name, expiry, category }),
        );
      } else {
        sessionStorage.removeItem(addDraftKey(fridgeId));
      }
    } catch {
      /* Ignore storage failures in restricted contexts. */
    }
  }, [fridgeId, step, name, expiry, category, defaultExpiry, photo]);

  function focusInvalidField(input: HTMLInputElement | null) {
    if (!input) return;
    input.focus({ preventScroll: true });
    input.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  async function selectPhoto(file: File | undefined) {
    if (!file) return;
    analyzeAbortRef.current?.abort();
    analyzeAbortRef.current = null;
    setAnalyzing(false);
    const seq = ++photoSeq.current;
    setPhotoBusy(true);
    setError(null);
    setAnalyzeError(null);
    try {
      const prepared = await preparePhoto(file);
      if (photoSeq.current !== seq) return;
      setPhoto(prepared);
      setAiDraft(null);
    } catch {
      if (photoSeq.current !== seq) return;
      setError("photo");
    } finally {
      if (photoSeq.current === seq) {
        setPhotoBusy(false);
      }
    }
  }

  async function analyzeWithAi() {
    if (!photo || analyzing || photoBusy) return;
    analyzeAbortRef.current?.abort();
    const controller = new AbortController();
    analyzeAbortRef.current = controller;
    setAnalyzing(true);
    setAnalyzeError(null);
    try {
      const response = await fetch(`${inventoryEndpoint(fridgeId)}/analyze`, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jpeg_base64: photo }),
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      if (!response.ok) {
        const errorBody = (await response.json().catch(() => null)) as Record<
          string,
          unknown
        > | null;
        if (controller.signal.aborted) return;
        const code =
          typeof errorBody?.error === "string" ? errorBody.error : "";
        if (code === "UNIDENTIFIABLE") {
          setAnalyzeError(
            th
              ? "AI ไม่แน่ใจว่าเป็นอาหารชนิดใด คุณสามารถกรอกข้อมูลเองต่อได้"
              : "AI could not reliably identify this item. You can still fill the details manually.",
          );
        } else if (response.status === 429) {
          setAnalyzeError(
            th
              ? "ใช้งาน AI เกินโควต้าชั่วคราว กรุณากรอกข้อมูลเองหรือรอสักครู่"
              : "AI limit reached briefly. Fill manually or try again shortly.",
          );
        } else if (response.status === 503) {
          setAnalyzeError(
            th
              ? "ยังไม่ได้ตั้งค่า Gemini API key สำหรับตู้เย็นนี้ สามารถกรอกข้อมูลเองได้"
              : "Gemini API is not configured for this fridge. You can fill details manually.",
          );
        } else {
          setAnalyzeError(
            th
              ? "วิเคราะห์รูปด้วย AI ไม่สำเร็จ สามารถกรอกข้อมูลเองได้"
              : "Could not analyze photo with AI. You can fill details manually.",
          );
        }
        return;
      }
      const body = (await response.json().catch(() => null)) as Record<
        string,
        unknown
      > | null;
      if (controller.signal.aborted) return;
      if (!body) {
        setAnalyzeError(
          th
            ? "วิเคราะห์รูปด้วย AI ไม่สำเร็จ สามารถกรอกข้อมูลเองได้"
            : "Could not analyze photo with AI. You can fill details manually.",
        );
        return;
      }

      const draftTh =
        typeof body.name_th === "string" ? body.name_th.trim() : "";
      const draftEn =
        typeof body.name_en === "string" ? body.name_en.trim() : "";
      const draftCategory =
        typeof body.category === "string" &&
        Object.hasOwn(categories, body.category)
          ? body.category
          : "Other";
      const draftExpiry =
        typeof body.estimated_expiry_date === "string" &&
        isValidIsoDate(body.estimated_expiry_date)
          ? body.estimated_expiry_date
          : addDaysBangkok(7);
      const storageTh =
        typeof body.storage_recommendation_th === "string"
          ? body.storage_recommendation_th.trim()
          : "";
      const storageEn =
        typeof body.storage_recommendation_en === "string"
          ? body.storage_recommendation_en.trim()
          : "";

      setName((th ? draftTh : draftEn) || draftTh || draftEn);
      setCategory(draftCategory);
      setExpiry(draftExpiry);
      setAiDraft({
        nameTh: draftTh,
        nameEn: draftEn,
        storageTh,
        storageEn,
      });
      setError(null);
      setStep("review");
    } catch (err) {
      if (
        controller.signal.aborted ||
        (err instanceof Error && err.name === "AbortError")
      ) {
        return;
      }
      setAnalyzeError(
        th
          ? "เชื่อมต่อ AI ไม่ได้ชั่วคราว สามารถกรอกข้อมูลเองได้"
          : "Could not reach AI right now. You can fill details manually.",
      );
    } finally {
      if (analyzeAbortRef.current === controller) {
        analyzeAbortRef.current = null;
        setAnalyzing(false);
      }
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || photoBusy) return;
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("name");
      focusInvalidField(nameInputRef.current);
      return;
    }
    if (!isValidIsoDate(expiry)) {
      setError("expiry");
      focusInvalidField(expiryInputRef.current);
      return;
    }
    const bilingual = aiDraft
      ? {
          name_th: th
            ? trimmedName
            : trimmedName === aiDraft.nameEn
              ? aiDraft.nameTh || trimmedName
              : trimmedName,
          name_en: !th
            ? trimmedName
            : trimmedName === aiDraft.nameTh
              ? aiDraft.nameEn || trimmedName
              : trimmedName,
          ...(aiDraft.storageTh
            ? { storage_recommendation_th: aiDraft.storageTh }
            : {}),
          ...(aiDraft.storageEn
            ? { storage_recommendation_en: aiDraft.storageEn }
            : {}),
        }
      : {};
    const payload = {
      name: trimmedName,
      estimated_expiry_date: expiry,
      category,
      jpeg_base64: photo,
      ...bilingual,
    };
    const key = JSON.stringify(payload);
    if (attempt.current?.payload !== key) {
      attempt.current = { payload: key, id: crypto.randomUUID() };
    }
    const itemId = attempt.current.id;
    setSaving(true);
    setError(null);
    try {
      const response = await fetch(inventoryEndpoint(fridgeId), {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ item_id: itemId, ...payload }),
      });
      if (!response.ok) throw new Error("Save failed");
      try {
        sessionStorage.removeItem(addDraftKey(fridgeId));
      } catch {
        /* Ignore storage errors. */
      }
      onAdded();
      toast.success(t.saved);
      void navigate("/fridges/" + encodeURIComponent(fridgeId), {
        replace: true,
      });
    } catch {
      setError("save");
      setSaving(false);
    }
  }

  if (step === "capture") {
    return (
      <AddFoodCaptureStep
        fridgeId={fridgeId}
        language={language}
        photo={photo}
        photoBusy={photoBusy}
        analyzing={analyzing}
        photoError={error === "photo"}
        analyzeError={analyzeError}
        onSelectPhoto={(file) => void selectPhoto(file)}
        onClearPhoto={() => {
          photoSeq.current++;
          analyzeAbortRef.current?.abort();
          analyzeAbortRef.current = null;
          setAnalyzing(false);
          setPhotoBusy(false);
          setPhoto(null);
          setAiDraft(null);
          setAnalyzeError(null);
          setError(null);
        }}
        onAnalyze={() => void analyzeWithAi()}
        onSkipToManual={() => {
          analyzeAbortRef.current?.abort();
          analyzeAbortRef.current = null;
          setAnalyzing(false);
          setAnalyzeError(null);
          setError((prev) => (prev === "photo" ? null : prev));
          setStep("review");
        }}
      />
    );
  }

  const presets = [
    [3, th ? "อีก 3 วัน" : "In 3 days"],
    [7, th ? "อีก 7 วัน" : "In 7 days"],
    [14, th ? "อีก 14 วัน" : "In 14 days"],
    [30, th ? "อีก 30 วัน" : "In 30 days"],
  ] as const;

  const storageTip = aiDraft
    ? (th ? aiDraft.storageTh : aiDraft.storageEn) ||
      aiDraft.storageTh ||
      aiDraft.storageEn
    : "";

  return (
    <Card className="mx-auto w-full max-w-2xl">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-col gap-1">
          <h1 className="m-0 text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            {t.addFood}
          </h1>
          <p className="m-0 text-sm text-muted-foreground">
            {th
              ? "วันหมดอายุเริ่มต้นเป็นค่าประมาณ ปรับตามฉลากได้"
              : "The default expiry is an estimate. Check the label and adjust it if needed."}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={saving}
          onClick={() => {
            setError((prev) => (prev === "photo" ? null : prev));
            setStep("capture");
          }}
        >
          <Camera size={15} aria-hidden="true" />
          {th ? "เปลี่ยนรูป / สแกนใหม่" : "Change photo"}
        </Button>
      </div>

      {aiDraft && (
        <StatusAlert variant="success">
          {th
            ? "AI เติมข้อมูลให้แล้ว ตรวจสอบและแก้ไขได้ก่อนบันทึก"
            : "AI filled these fields — review and edit before saving."}
        </StatusAlert>
      )}

      <form
        className="flex flex-col gap-4"
        noValidate
        onSubmit={(event) => void save(event)}
      >
        <fieldset
          disabled={saving}
          className="m-0 flex flex-col gap-4 border-0 p-0"
        >
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${formId}-name`}>{t.name}</Label>
            <Input
              id={`${formId}-name`}
              ref={nameInputRef}
              name="name"
              value={name}
              onChange={(e) => {
                const next = e.target.value;
                setName(next);
                if (error === "name" && next.trim()) setError(null);
              }}
              required
              aria-invalid={error === "name"}
              aria-describedby={
                error === "name" ? "food-name-error" : undefined
              }
              maxLength={100}
              autoComplete="off"
              placeholder={th ? "เช่น นมสด, ไข่ไก่" : "e.g. Milk, Eggs"}
            />
          </div>
          {error === "name" && (
            <div id="food-name-error">
              <StatusAlert>
                {th ? "กรุณากรอกชื่ออาหาร" : "Please enter a food name."}
              </StatusAlert>
            </div>
          )}

          <div className="flex flex-col gap-2">
            <Label htmlFor={`${formId}-expiry`}>{t.expiry}</Label>
            <Input
              id={`${formId}-expiry`}
              ref={expiryInputRef}
              name="expiry"
              type="date"
              value={expiry}
              onChange={(e) => {
                const next = e.target.value;
                setExpiry(next);
                if (error === "expiry" && next) setError(null);
              }}
              required
              aria-invalid={error === "expiry"}
              aria-describedby={
                error === "expiry"
                  ? "food-expiry-error expiry-help"
                  : "expiry-help"
              }
            />
            {error === "expiry" && (
              <div id="food-expiry-error">
                <StatusAlert>
                  {th ? "กรุณาเลือกวันหมดอายุ" : "Please choose an expiry date."}
                </StatusAlert>
              </div>
            )}
            <fieldset className="m-0 flex flex-wrap gap-2 border-0 p-0 pt-1">
              <legend className="mb-1.5 text-xs font-medium text-muted-foreground">
                {th ? "วันหมดอายุนับจากวันนี้" : "Expiry from today"}
              </legend>
              {presets.map(([days, label]) => {
                const selected = expiry === addDaysBangkok(days);
                return (
                  <button
                    key={days}
                    type="button"
                    className={cn(
                      "inline-flex min-h-11 cursor-pointer items-center rounded-full border px-3.5 text-xs font-medium transition-colors",
                      selected
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-card text-foreground hover:bg-muted/60",
                    )}
                    aria-pressed={selected}
                    onClick={() => setExpiry(addDaysBangkok(days))}
                  >
                    {label}
                  </button>
                );
              })}
            </fieldset>
            <p className="m-0 text-xs text-muted-foreground" id="expiry-help">
              {expiry
                ? th
                  ? `ตรงกับ ${expiryLabel(expiry, "th")} · ${t.expiryHelp}`
                  : `${expiryLabel(expiry, "en")} · ${t.expiryHelp}`
                : t.expiryHelp}
            </p>
          </div>

          <AddFoodCategoryField
            category={category}
            language={language}
            onChange={setCategory}
          />
          {storageTip && (
            <p className="m-0 text-xs text-muted-foreground">
              {th
                ? `คำแนะนำการเก็บ: ${storageTip}`
                : `Storage tip: ${storageTip}`}
            </p>
          )}

          <AddFoodPhotoField
            photo={photo}
            photoBusy={photoBusy}
            language={language}
            onSelect={(file) => void selectPhoto(file)}
            onClear={() => {
              photoSeq.current++;
              setPhotoBusy(false);
              setPhoto(null);
              setAiDraft(null);
              setError((prev) => (prev === "photo" ? null : prev));
            }}
          />
        </fieldset>

        {photoBusy && (
          <output className="text-xs text-muted-foreground">{t.loading}</output>
        )}
        {(error === "photo" || error === "save") && (
          <StatusAlert
            action={
              error === "photo" ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setPhoto(null);
                    setAiDraft(null);
                    setError(null);
                  }}
                >
                  {th ? "ดำเนินการต่อโดยไม่มีรูป" : "Continue without photo"}
                </Button>
              ) : undefined
            }
          >
            {error === "photo" ? t.fileError : t.saveError}
          </StatusAlert>
        )}

        <div className="flex flex-wrap items-center gap-2.5 pt-2">
          <Button
            variant="primary"
            size="lg"
            className="flex-1 sm:min-w-36 sm:flex-none"
            disabled={saving || photoBusy}
            type="submit"
          >
            {saving ? t.saving : t.save}
          </Button>
          <Link
            className={cn(
              buttonVariants({ variant: "outline", size: "lg" }),
              "flex-1 sm:flex-none",
            )}
            to={"/fridges/" + encodeURIComponent(fridgeId)}
          >
            {t.cancel}
          </Link>
        </div>
      </form>
    </Card>
  );
}
