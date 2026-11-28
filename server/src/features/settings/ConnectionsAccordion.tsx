import {
  Camera,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  KeyRound,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { useState } from "react";
import type { SettingsView } from "./useSettings";

function GatewayTokenAccordionItem({
  view,
  expanded,
  onToggle,
}: {
  view: SettingsView;
  expanded: boolean;
  onToggle: () => void;
}) {
  const {
    t,
    settings,
    busy,
    showToken,
    setShowToken,
    copied,
    copyToken,
    rotateToken,
  } = view;
  const maskedToken =
    settings.gatewayToken.slice(0, 10) +
    "••••••••••••••••" +
    settings.gatewayToken.slice(-4);

  return (
    <div className="conn">
      <button
        type="button"
        className="conn-row"
        aria-expanded={expanded}
        onClick={onToggle}
      >
        <span className="connection-icon" aria-hidden="true">
          <Camera size={20} />
        </span>
        <span className="min-w-0 flex-1">
          <strong className="block">{t.gatewayToken}</strong>
          <span className="small">{t.gatewayTokenHelp}</span>
        </span>
        {expanded ? (
          <ChevronDown size={18} aria-hidden="true" />
        ) : (
          <ChevronRight size={18} aria-hidden="true" />
        )}
      </button>

      {expanded && (
        <div className="conn-body min-w-0">
          <code className="connection-token rounded-md bg-secondary px-3 py-2 break-all">
            {showToken ? settings.gatewayToken : maskedToken}
          </code>
          <div className="form-actions">
            <button
              type="button"
              className="text-action"
              onClick={() => setShowToken((prev) => !prev)}
            >
              <KeyRound size={16} aria-hidden="true" />
              {showToken ? t.hideToken : t.showToken}
            </button>
            <button
              type="button"
              className="text-action"
              onClick={() => void copyToken()}
            >
              {copied ? (
                <Check size={16} aria-hidden="true" />
              ) : (
                <Copy size={16} aria-hidden="true" />
              )}
              {copied ? t.copied : t.copyToken}
            </button>
            <button
              type="button"
              className="text-action text-action-danger"
              disabled={busy}
              onClick={() => void rotateToken()}
            >
              <RotateCcw size={16} aria-hidden="true" />
              {t.rotateToken}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function GeminiKeyAccordionItem({
  view,
  expanded,
  onToggle,
}: {
  view: SettingsView;
  expanded: boolean;
  onToggle: () => void;
}) {
  const {
    t,
    settings,
    busy,
    geminiKeyInput,
    setGeminiKeyInput,
    saveGeneral,
    clearGeminiKey,
    language,
  } = view;
  const th = language === "th";
  const statusSubtitle = settings.hasGeminiApiKey
    ? t.geminiKeySaved
    : th
      ? "ยังไม่ตั้งค่าคีย์ส่วนตัว"
      : "No custom key saved";

  return (
    <div className="conn">
      <button
        type="button"
        className="conn-row"
        aria-expanded={expanded}
        onClick={onToggle}
      >
        <span className="connection-icon" aria-hidden="true">
          <Sparkles size={20} />
        </span>
        <span className="min-w-0 flex-1">
          <strong className="block">{t.geminiKey}</strong>
          <span className="small">{statusSubtitle}</span>
        </span>
        {expanded ? (
          <ChevronDown size={18} aria-hidden="true" />
        ) : (
          <ChevronRight size={18} aria-hidden="true" />
        )}
      </button>

      {expanded && (
        <form
          className="conn-body add-form"
          onSubmit={(event) => void saveGeneral(event)}
        >
          <fieldset disabled={busy}>
            <label>
              {t.geminiKey}
              <input
                type="password"
                value={geminiKeyInput}
                onChange={(event) => setGeminiKeyInput(event.target.value)}
                maxLength={256}
                placeholder={t.geminiKeyPlaceholder}
                autoComplete="off"
              />
            </label>
          </fieldset>
          <div className="form-actions">
            <button className="primary sm" disabled={busy} type="submit">
              {busy ? t.saving : t.save}
            </button>
            {settings.hasGeminiApiKey && (
              <button
                type="button"
                className="text-action text-action-danger"
                disabled={busy}
                onClick={() => void clearGeminiKey()}
              >
                {t.clearGeminiKey}
              </button>
            )}
          </div>
        </form>
      )}
    </div>
  );
}

export function ConnectionsAccordion({ view }: { view: SettingsView }) {
  const th = view.language === "th";
  const [openKey, setOpenKey] = useState<"gateway" | "gemini" | null>(null);

  return (
    <section className="panel flex flex-col gap-3">
      <div>
        <h2>{th ? "การเชื่อมต่ออุปกรณ์และ AI" : "Connections"}</h2>
        <p className="sub">
          {th
            ? "โทเคนสำหรับ Raspberry Pi Gateway และ Gemini API Key"
            : "Camera gateway Bearer token and optional Gemini AI key."}
        </p>
      </div>

      <div className="conns">
        <GatewayTokenAccordionItem
          view={view}
          expanded={openKey === "gateway"}
          onToggle={() =>
            setOpenKey((prev) => (prev === "gateway" ? null : "gateway"))
          }
        />
        <GeminiKeyAccordionItem
          view={view}
          expanded={openKey === "gemini"}
          onToggle={() =>
            setOpenKey((prev) => (prev === "gemini" ? null : "gemini"))
          }
        />
      </div>
    </section>
  );
}
