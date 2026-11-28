import { CheckCircle2, Circle, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { computeSetupProgress } from "./setup-progress";
import type { SettingsView } from "./useSettings";

export function FamilySetupGuide({ view }: { view: SettingsView }) {
  const { language, lineLinked, settings, hasDevices } = view;
  const th = language === "th";
  const progress = computeSetupProgress({
    lineLinked,
    hasDevices,
    memberCount: settings.members.length,
    hasGeminiKey: settings.hasGeminiApiKey,
  });

  const stepList = [
    {
      done: progress.steps.fridgeCreated,
      label: th ? "สร้างตู้เย็นแล้ว" : "Fridge created",
    },
    {
      done: progress.steps.lineLinked,
      label: th ? "เชื่อม LINE ของครอบครัว" : "Connect family LINE",
    },
    {
      done: progress.steps.hasDevices,
      label: th
        ? "เชื่อม Gateway ด้วยโทเคนและรับข้อมูลจริง"
        : "Connect gateway with token & verify device heartbeat",
    },
    {
      done: progress.steps.hasFamilyOrKey,
      label: th
        ? "เชิญคนในครอบครัว หรือใส่ Gemini API key"
        : "Invite family members or add Gemini API key",
    },
  ];

  return (
    <section className="panel flex flex-col gap-3">
      <div className="page-head">
        <div>
          <h2>
            {th ? "เตรียมตู้เย็นให้ครอบครัวใช้งาน" : "Set up your family fridge"}
          </h2>
          <p className="sub">
            {th
              ? `คืบหน้าแล้ว ${progress.completed} จาก ${progress.total} ขั้นตอน`
              : `${progress.completed} of ${progress.total} setup steps complete`}
          </p>
        </div>
        <Badge variant="lime" className="num">
          {progress.percent}%
        </Badge>
      </div>
      <div className="progress-track" aria-hidden="true">
        <div
          className="progress-fill"
          style={{ width: `${progress.percent}%` }}
        />
      </div>
      <ul className="setup-steps">
        {stepList.map((step) => (
          <li
            key={step.label}
            className={`setup-step${step.done ? "done" : ""}`}
          >
            {step.done ? (
              <CheckCircle2 size={18} aria-hidden="true" />
            ) : (
              <Circle size={18} aria-hidden="true" />
            )}
            <span>{step.label}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function GeneralSettings({ view }: { view: SettingsView }) {
  const { t, busy, name, setName, saveGeneral } = view;
  const th = view.language === "th";
  return (
    <section
      className="panel flex flex-col gap-3"
      aria-labelledby="general-title"
    >
      <h2 id="general-title">{th ? "ข้อมูลตู้เย็น" : "Fridge details"}</h2>
      <form
        className="add-form fridge-name-form"
        onSubmit={(event) => void saveGeneral(event)}
      >
        <fieldset disabled={busy}>
          <label>
            {t.fridgeName}
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
              maxLength={80}
            />
          </label>
        </fieldset>
        <div className="form-actions">
          <button className="primary" disabled={busy} type="submit">
            {busy ? t.saving : t.save}
          </button>
        </div>
      </form>
    </section>
  );
}

export function DangerZone({ view }: { view: SettingsView }) {
  const { t, busy, removeFridge, language } = view;
  return (
    <section
      className="panel flex flex-col gap-3"
      aria-labelledby="danger-title"
    >
      <h2 id="danger-title" className="text-[var(--bad-ink)]">
        {t.dangerZone}
      </h2>
      <p className="sub">
        {language === "th"
          ? "การลบตู้เย็นจะลบข้อมูลอาหาร ค่าเซนเซอร์ และรูปภาพทั้งหมดอย่างถาวร"
          : "Deleting this fridge permanently removes all food items, telemetry, and photos."}
      </p>
      <div className="form-actions">
        <button
          type="button"
          className="danger"
          disabled={busy}
          onClick={() => void removeFridge()}
        >
          <Trash2 size={17} aria-hidden="true" />
          {t.deleteFridge}
        </button>
      </div>
    </section>
  );
}
