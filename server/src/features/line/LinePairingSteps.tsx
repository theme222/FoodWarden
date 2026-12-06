import { Check, Copy } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { copyTextSafe } from "@/lib/browser";
import { cn } from "@/lib/utils";
import type { LineView } from "./useLineConnection";

export function safeFriendUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith("//")) return null;
  try {
    const parsed = new URL(trimmed);
    if (
      parsed.protocol === "https:" ||
      parsed.protocol === "http:" ||
      parsed.protocol === "line:"
    ) {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}

function AddLineFriend({ view }: { view: LineView }) {
  const { th, fridgeId, data } = view;
  if (!data) return null;
  const friendUrl = safeFriendUrl(data.friend_url);
  return (
    <div className="flex min-w-0 flex-col justify-between gap-3 rounded-lg border border-border/80 bg-muted/35 p-4">
      <div className="flex flex-col gap-1.5">
        <h3 className="m-0 text-sm font-bold text-foreground">
          {th ? "1. เพิ่ม FoodWarden ใน LINE" : "1. Add FoodWarden in LINE"}
        </h3>
        <p className="m-0 text-sm leading-relaxed text-muted-foreground">
          {th
            ? fridgeId
              ? "เพิ่มเพื่อนบอท แล้วเชิญบอทเข้ากลุ่มครอบครัวที่ต้องการแจ้งเตือน"
              : "เพิ่มเพื่อนบอท FoodWarden เพื่อรับการแจ้งเตือนส่วนตัว"
            : fridgeId
              ? "Add the bot, then invite it to your family group."
              : "Add the FoodWarden bot for private notifications."}
        </p>
      </div>
      {friendUrl ? (
        <div className="flex flex-wrap items-center gap-3">
          <div className="rounded-lg border border-border bg-white p-1.5 shadow-2xs">
            <QRCodeSVG
              value={friendUrl}
              size={104}
              marginSize={2}
              className="block h-auto max-w-full"
              title={
                th ? "สแกนเพื่อเพิ่มเพื่อน FoodWarden" : "Scan to add FoodWarden"
              }
            />
          </div>
          <a
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "min-h-11",
            )}
            href={friendUrl}
            target="_blank"
            rel="noreferrer"
          >
            {th ? "เพิ่มเพื่อนใน LINE" : "Add friend in LINE"}
          </a>
        </div>
      ) : (
        <p className="m-0 text-xs leading-relaxed text-muted-foreground">
          {th
            ? "ผู้ดูแลต้องเพิ่มลิงก์บอทก่อนแสดง QR code หากเพิ่มเพื่อนแล้ว สามารถใช้รหัสด้านล่างได้เลย"
            : "The administrator must set the bot link to show a QR code. If already added, continue below."}
        </p>
      )}
    </div>
  );
}

function CreatePairingCode({ view }: { view: LineView }) {
  const { th, busy, action } = view;
  return (
    <Button
      type="button"
      variant="secondary"
      className="w-fit"
      disabled={busy}
      onClick={() => void action("pair")}
    >
      {busy
        ? th
          ? "กำลังสร้าง…"
          : "Creating…"
        : th
          ? "สร้างรหัสเชื่อมต่อ"
          : "Create connection code"}
    </Button>
  );
}

function PairingCode({ view }: { view: LineView }) {
  const { th, code, seconds } = view;
  const [copied, setCopied] = useState(false);
  if (!code) return <CreatePairingCode view={view} />;
  if (seconds <= 0) {
    return (
      <div className="flex flex-col gap-2">
        <p className="m-0 text-xs text-muted-foreground">
          {th
            ? "รหัสเชื่อมต่อหมดอายุแล้ว กรุณาสร้างรหัสใหม่"
            : "Connection code expired. Create a new code."}
        </p>
        <CreatePairingCode view={view} />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <code className="max-w-full rounded-lg bg-primary px-3.5 py-2 font-mono text-base font-bold tracking-wider break-all text-on-dark-accent select-all sm:text-lg">
          {code.code}
        </code>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            void copyTextSafe(code.code).then((ok) => {
              if (ok) {
                setCopied(true);
                window.setTimeout(() => setCopied(false), 2000);
                toast.success(th ? "คัดลอกรหัสแล้ว" : "Code copied");
              } else {
                toast.error(
                  th
                    ? "คัดลอกไม่ได้ กรุณาเลือกรหัสเพื่อคัดลอกเอง"
                    : "Select the code to copy it manually",
                );
              }
            });
          }}
        >
          {copied ? (
            <Check size={16} aria-hidden="true" />
          ) : (
            <Copy size={16} aria-hidden="true" />
          )}
          {copied ? (th ? "คัดลอกแล้ว" : "Copied") : th ? "คัดลอก" : "Copy"}
        </Button>
      </div>
      <p className="m-0 text-xs text-muted-foreground tabular-nums">
        {th ? "หมดอายุใน" : "Expires in"} {Math.floor(seconds / 60)}:
        {String(seconds % 60).padStart(2, "0")} ·{" "}
        {th
          ? "รหัสใช้ได้ครั้งเดียว อย่าส่งให้คนที่ไม่รู้จัก"
          : "One use only. Keep it private."}
      </p>
      <output className="text-xs text-muted-foreground">
        {th
          ? "ส่งรหัสแล้วรอสักครู่ หน้านี้จะอัปเดตเอง"
          : "After sending, this page updates automatically."}
      </output>
    </div>
  );
}

export function LinePairingSteps({ view }: { view: LineView }) {
  const { th, fridgeId } = view;
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <AddLineFriend view={view} />
      <div className="flex min-w-0 flex-col justify-between gap-3 rounded-lg border border-border/80 bg-muted/35 p-4">
        <div className="flex flex-col gap-1.5">
          <h3 className="m-0 text-sm font-bold text-foreground">
            {th ? "2. ส่งรหัสในแชทกับบอท" : "2. Send a code to the bot"}
          </h3>
          <p className="m-0 text-sm leading-relaxed text-muted-foreground">
            {th
              ? fridgeId
                ? "ส่งในกลุ่มที่เชิญบอทแล้ว หรือแชทกับบอทโดยตรง"
                : "ส่งในแชทส่วนตัวกับบอทเท่านั้น ไม่ส่งรหัสส่วนตัวในกลุ่ม"
              : fridgeId
                ? "Send it in the group or directly to the bot."
                : "Send personal codes in a direct chat, never in a group."}
          </p>
        </div>
        <PairingCode view={view} />
      </div>
    </div>
  );
}
