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
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
    <div className="py-1">
      <button
        type="button"
        className="flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-lg px-2 py-2 text-start text-foreground transition-colors hover:bg-muted/50"
        aria-expanded={expanded}
        onClick={onToggle}
      >
        <span className="shrink-0 text-muted-foreground" aria-hidden="true">
          <Camera size={20} />
        </span>
        <span className="min-w-0 flex-1">
          <strong className="block text-sm font-semibold text-foreground">
            {t.gatewayToken}
          </strong>
          <span className="block text-xs text-muted-foreground">
            {t.gatewayTokenHelp}
          </span>
        </span>
        {expanded ? (
          <ChevronDown
            size={18}
            className="shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
        ) : (
          <ChevronRight
            size={18}
            className="shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
        )}
      </button>

      {expanded && (
        <div className="flex min-w-0 flex-col gap-2.5 px-2 pt-1 pb-3">
          <code className="block rounded-lg border border-border bg-secondary/60 px-3 py-2.5 font-mono text-xs break-all text-foreground">
            {showToken ? settings.gatewayToken : maskedToken}
          </code>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setShowToken((prev) => !prev)}
            >
              <KeyRound size={15} aria-hidden="true" />
              {showToken ? t.hideToken : t.showToken}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => void copyToken()}
            >
              {copied ? (
                <Check size={15} aria-hidden="true" />
              ) : (
                <Copy size={15} aria-hidden="true" />
              )}
              {copied ? t.copied : t.copyToken}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-bad-ink hover:bg-bad-soft hover:text-bad-ink"
              disabled={busy}
              onClick={() => void rotateToken()}
            >
              <RotateCcw size={15} aria-hidden="true" />
              {t.rotateToken}
            </Button>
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
  const inputId = useId();
  const th = language === "th";
  const statusSubtitle = settings.hasGeminiApiKey
    ? t.geminiKeySaved
    : th
      ? "ยังไม่ตั้งค่าคีย์ส่วนตัว"
      : "No custom key saved";

  return (
    <div className="py-1">
      <button
        type="button"
        className="flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-lg px-2 py-2 text-start text-foreground transition-colors hover:bg-muted/50"
        aria-expanded={expanded}
        onClick={onToggle}
      >
        <span className="shrink-0 text-muted-foreground" aria-hidden="true">
          <Sparkles size={20} />
        </span>
        <span className="min-w-0 flex-1">
          <strong className="block text-sm font-semibold text-foreground">
            {t.geminiKey}
          </strong>
          <span className="block text-xs text-muted-foreground">
            {statusSubtitle}
          </span>
        </span>
        {expanded ? (
          <ChevronDown
            size={18}
            className="shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
        ) : (
          <ChevronRight
            size={18}
            className="shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
        )}
      </button>

      {expanded && (
        <form
          className="flex flex-col gap-3 px-2 pt-1 pb-3"
          onSubmit={(event) => void saveGeneral(event)}
        >
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={inputId}>{t.geminiKey}</Label>
            <Input
              id={inputId}
              type="password"
              value={geminiKeyInput}
              disabled={busy}
              onChange={(event) => setGeminiKeyInput(event.target.value)}
              maxLength={256}
              placeholder={t.geminiKeyPlaceholder}
              autoComplete="off"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="sm" disabled={busy} type="submit">
              {busy ? t.saving : t.save}
            </Button>
            {settings.hasGeminiApiKey && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-bad-ink hover:bg-bad-soft hover:text-bad-ink"
                disabled={busy}
                onClick={() => void clearGeminiKey()}
              >
                {t.clearGeminiKey}
              </Button>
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
    <Card className="flex flex-col gap-3 p-4 sm:p-5">
      <div className="flex flex-col gap-0.5">
        <h2 className="m-0 text-base font-bold text-foreground">
          {th ? "การเชื่อมต่ออุปกรณ์และ AI" : "Connections"}
        </h2>
        <p className="m-0 text-sm text-muted-foreground">
          {th
            ? "โทเคนสำหรับ Raspberry Pi Gateway และ Gemini API Key"
            : "Camera gateway Bearer token and optional Gemini AI key."}
        </p>
      </div>

      <div className="divide-y divide-border">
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
    </Card>
  );
}
