import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import type { LineView } from "./useLineConnection";

function AddLineFriend({ view }: { view: LineView }) {
  const { th, fridgeId, data } = view;
  if (!data) return null;
  return (
    <div>
      <h3>{th ? "1. เพิ่ม FoodWarden ใน LINE" : "1. Add FoodWarden in LINE"}</h3>
      <p className="sub">
        {th
          ? fridgeId
            ? "เพิ่มเพื่อนบอท แล้วเชิญบอทเข้ากลุ่มครอบครัวที่ต้องการแจ้งเตือน"
            : "เพิ่มเพื่อนบอท FoodWarden เพื่อรับการแจ้งเตือนส่วนตัว"
          : fridgeId
            ? "Add the bot, then invite it to your family group."
            : "Add the FoodWarden bot for private notifications."}
      </p>
      {data.friend_url ? (
        <div className="flex flex-col items-start gap-3">
          <a
            className="primary sm"
            href={data.friend_url}
            target="_blank"
            rel="noreferrer"
          >
            {th ? "เพิ่มเพื่อนใน LINE" : "Add friend in LINE"}
          </a>
          <QRCodeSVG
            value={data.friend_url}
            size={128}
            marginSize={4}
            className="h-auto max-w-full"
            title={th ? "สแกนเพื่อเพิ่มเพื่อน FoodWarden" : "Scan to add FoodWarden"}
          />
        </div>
      ) : (
        <p className="small">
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
    <button
      type="button"
      className="primary"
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
    </button>
  );
}

function PairingCode({ view }: { view: LineView }) {
  const { th, code, seconds } = view;
  const [copied, setCopied] = useState(false);
  if (!code || seconds <= 0) return <CreatePairingCode view={view} />;
  return (
    <div className="flex flex-col gap-2">
      <div className="pairing-code">
        <code className="break-all">{code.code}</code>
        <button
          type="button"
          className="btn sm min-h-11 sm:min-h-10"
          onClick={() =>
            void navigator.clipboard
              .writeText(code.code)
              .then(() => {
                setCopied(true);
                window.setTimeout(() => setCopied(false), 2000);
                toast.success(th ? "คัดลอกรหัสแล้ว" : "Code copied");
              })
              .catch(() =>
                toast.error(
                  th
                    ? "คัดลอกไม่ได้ กรุณาเลือกรหัสเพื่อคัดลอกเอง"
                    : "Select the code to copy it manually",
                ),
              )
          }
        >
          {copied ? (
            <Check size={16} aria-hidden="true" />
          ) : (
            <Copy size={16} aria-hidden="true" />
          )}
          {copied ? (th ? "คัดลอกแล้ว" : "Copied") : th ? "คัดลอก" : "Copy"}
        </button>
      </div>
      <p className="small num">
        {th ? "หมดอายุใน" : "Expires in"} {Math.floor(seconds / 60)}:
        {String(seconds % 60).padStart(2, "0")} ·{" "}
        {th
          ? "รหัสใช้ได้ครั้งเดียว อย่าส่งให้คนที่ไม่รู้จัก"
          : "One use only. Keep it private."}
      </p>
      <output className="small">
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
    <div className="line-steps">
      <AddLineFriend view={view} />
      <div>
        <h3>{th ? "2. ส่งรหัสในแชทกับบอท" : "2. Send a code to the bot"}</h3>
        <p className="sub">
          {th
            ? fridgeId
              ? "ส่งในกลุ่มที่เชิญบอทแล้ว หรือแชทกับบอทโดยตรง"
              : "ส่งในแชทส่วนตัวกับบอทเท่านั้น ไม่ส่งรหัสส่วนตัวในกลุ่ม"
            : fridgeId
              ? "Send it in the group or directly to the bot."
              : "Send personal codes in a direct chat, never in a group."}
        </p>
        <PairingCode view={view} />
      </div>
    </div>
  );
}
