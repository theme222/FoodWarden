import { Copy, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { SettingsView } from "./useSettings";

export function MemberSettings({ view }: { view: SettingsView }) {
  const {
    t,
    settings,
    busy,
    inviteEmail,
    setInviteEmail,
    inviteRole,
    setInviteRole,
    removeMember,
    inviteMember,
    language,
    fridgeId,
  } = view;
  const ownerCount = settings.members.filter((m) => m.role === "owner").length;
  return (
    <section
      className="panel flex flex-col gap-3"
      aria-labelledby="members-title"
    >
      <div className="page-head">
        <div>
          <h2 id="members-title">{t.members}</h2>
          <p className="sub">
            {language === "th"
              ? "เพิ่มอีเมลเพื่อให้สิทธิ์ จากนั้นส่งลิงก์เว็บให้สมาชิกเข้าด้วย Google อีเมลเดียวกัน"
              : "Add an email to grant access, then share this link for Google sign-in."}
          </p>
        </div>
        <button
          type="button"
          className="btn sm"
          onClick={() =>
            void navigator.clipboard
              .writeText(
                new URL(
                  "/fridges/" + encodeURIComponent(fridgeId),
                  window.location.origin,
                ).href,
              )
              .then(() =>
                toast.success(
                  language === "th" ? "คัดลอกลิงก์แล้ว" : "Link copied",
                ),
              )
              .catch(() =>
                toast.error(
                  language === "th"
                    ? "คัดลอกไม่ได้ กรุณาคัดลอกจากแถบที่อยู่"
                    : "Copy the link from your address bar",
                ),
              )
          }
        >
          <Copy size={15} aria-hidden="true" />
          {language === "th" ? "คัดลอกลิงก์ให้ครอบครัว" : "Copy family link"}
        </button>
      </div>

      <ul className="member-list">
        {settings.members.map((member) => {
          const isLastOwner = member.role === "owner" && ownerCount <= 1;
          return (
            <li key={member.email} className="member-row">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <strong className="break-all">{member.email}</strong>
                <span className="small">
                  {member.role === "owner" ? t.ownerBadge : t.memberBadge}
                </span>
              </div>
              <button
                type="button"
                className="text-action text-action-danger"
                disabled={busy || isLastOwner}
                onClick={() => void removeMember(member.email)}
              >
                <Trash2 size={16} aria-hidden="true" />
                {t.removeMember}
              </button>
            </li>
          );
        })}
      </ul>

      <form
        className="invite-form"
        onSubmit={(event) => void inviteMember(event)}
      >
        <label className="invite-email">
          {t.inviteEmail}
          <input
            type="email"
            value={inviteEmail}
            onChange={(event) => setInviteEmail(event.target.value)}
            autoComplete="email"
            required
          />
        </label>
        <fieldset className="visible-choices invite-role" disabled={busy}>
          <legend>{t.inviteRole}</legend>
          <div>
            <label>
              <input
                type="radio"
                name="invite-role"
                checked={inviteRole === "member"}
                onChange={() => setInviteRole("member")}
              />
              <span>
                {t.memberBadge}
                <small>
                  {language === "th"
                    ? "ดูและจัดการอาหาร"
                    : "View and manage food"}
                </small>
              </span>
            </label>
            <label>
              <input
                type="radio"
                name="invite-role"
                checked={inviteRole === "owner"}
                onChange={() => setInviteRole("owner")}
              />
              <span>
                {t.ownerBadge}
                <small>
                  {language === "th"
                    ? "จัดการสมาชิกและการตั้งค่าด้วย"
                    : "Also manage members and settings"}
                </small>
              </span>
            </label>
          </div>
        </fieldset>
        <button className="primary" disabled={busy} type="submit">
          {t.inviteMember}
        </button>
      </form>
    </section>
  );
}
