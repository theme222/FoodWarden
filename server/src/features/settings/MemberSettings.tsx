import { Copy, Trash2 } from "lucide-react";
import { useId } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { copyTextSafe } from "@/lib/browser";
import { cn } from "@/lib/utils";
import type { MemberRole } from "@/lib/types";
import type { SettingsView } from "./useSettings";

function MemberRoleSelect({
  email,
  role,
  disabled,
  language,
  ownerLabel,
  memberLabel,
  onChange,
}: {
  email: string;
  role: MemberRole;
  disabled: boolean;
  language: SettingsView["language"];
  ownerLabel: string;
  memberLabel: string;
  onChange: (nextRole: MemberRole) => void;
}) {
  const isOwner = role === "owner";
  return (
    <Select
      value={role}
      disabled={disabled}
      onValueChange={(next) => {
        if ((next === "owner" || next === "member") && next !== role) {
          onChange(next);
        }
      }}
    >
      <SelectTrigger
        size="sm"
        variant={isOwner ? "lime" : "neutral"}
        aria-label={`${language === "th" ? "สิทธิ์ของ" : "Role for"} ${email}`}
      >
        <SelectValue>{isOwner ? ownerLabel : memberLabel}</SelectValue>
      </SelectTrigger>
      <SelectContent align="start">
        <SelectItem value="owner">{ownerLabel}</SelectItem>
        <SelectItem value="member">{memberLabel}</SelectItem>
      </SelectContent>
    </Select>
  );
}

export function MemberSettings({ view }: { view: SettingsView }) {
  const {
    t,
    settings,
    busy,
    inviteEmail,
    setInviteEmail,
    inviteRole,
    setInviteRole,
    changeMemberRole,
    removeMember,
    inviteMember,
    language,
    fridgeId,
  } = view;
  const formId = useId();
  const ownerCount = settings.members.filter((m) => m.role === "owner").length;
  return (
    <Card size="sm" aria-labelledby="members-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-[13rem] flex-1 flex-col gap-1">
          <h2
            id="members-title"
            className="m-0 text-base font-bold text-foreground"
          >
            {t.members}
          </h2>
          <p className="m-0 text-sm leading-relaxed text-muted-foreground">
            {language === "th"
              ? "เพิ่มอีเมลเพื่อให้สิทธิ์ จากนั้นส่งลิงก์เว็บให้สมาชิกเข้าด้วย Google อีเมลเดียวกัน"
              : "Add an email to grant access, then share this link for Google sign-in."}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="shrink-0"
          onClick={() => {
            const familyUrl = new URL(
              "/fridges/" + encodeURIComponent(fridgeId),
              window.location.origin,
            ).href;
            void copyTextSafe(familyUrl).then((ok) => {
              if (ok) {
                toast.success(
                  language === "th" ? "คัดลอกลิงก์แล้ว" : "Link copied",
                );
              } else {
                toast.error(
                  language === "th"
                    ? `คัดลอกไม่ได้ ส่งลิงก์นี้ให้ครอบครัว: ${familyUrl}`
                    : `Share this link: ${familyUrl}`,
                );
              }
            });
          }}
        >
          <Copy size={15} aria-hidden="true" />
          {language === "th" ? "คัดลอกลิงก์ให้ครอบครัว" : "Copy family link"}
        </Button>
      </div>

      <ul className="m-0 divide-y divide-border rounded-lg border border-border/80 bg-muted/25 px-3">
        {settings.members.map((member) => {
          const isLastOwner = member.role === "owner" && ownerCount <= 1;
          return (
            <li
              key={member.email}
              className="flex flex-wrap items-center justify-between gap-2 py-2.5"
            >
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <strong className="text-sm font-semibold break-all text-foreground">
                  {member.email}
                </strong>
                <MemberRoleSelect
                  email={member.email}
                  role={member.role}
                  disabled={busy || isLastOwner}
                  language={language}
                  ownerLabel={t.ownerBadge}
                  memberLabel={t.memberBadge}
                  onChange={(nextRole) =>
                    void changeMemberRole(member.email, nextRole)
                  }
                />
              </div>
              <Button
                type="button"
                variant="dangerGhost"
                size="sm"
                disabled={busy || isLastOwner}
                onClick={() => void removeMember(member.email)}
              >
                <Trash2 size={15} aria-hidden="true" />
                {t.removeMember}
              </Button>
            </li>
          );
        })}
      </ul>

      <form
        className="flex flex-col gap-3 rounded-lg border border-border/80 bg-muted/30 p-4"
        onSubmit={(event) => void inviteMember(event)}
      >
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${formId}-email`}>{t.inviteEmail}</Label>
          <Input
            id={`${formId}-email`}
            type="email"
            className="w-full"
            value={inviteEmail}
            disabled={busy}
            onChange={(event) => setInviteEmail(event.target.value)}
            autoComplete="email"
            required
          />
        </div>
        <fieldset
          className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0"
          disabled={busy}
        >
          <legend className="mb-1 text-sm font-semibold text-foreground">
            {t.inviteRole}
          </legend>
          <div className="grid grid-cols-1 gap-2 min-[480px]:grid-cols-2">
            {(["member", "owner"] as const).map((role) => {
              const checked = inviteRole === role;
              const roleId = `${formId}-role-${role}`;
              const roleTitle = role === "owner" ? t.ownerBadge : t.memberBadge;
              const roleDesc =
                role === "owner"
                  ? language === "th"
                    ? "จัดการสมาชิกและการตั้งค่าด้วย"
                    : "Also manage members and settings"
                  : language === "th"
                    ? "ดูและจัดการอาหาร"
                    : "View and manage food";
              return (
                <label
                  key={role}
                  htmlFor={roleId}
                  aria-label={roleTitle}
                  className={cn(
                    "flex min-h-11 cursor-pointer items-start gap-2.5 rounded-lg border p-3 text-sm transition-colors",
                    checked
                      ? "border-primary/40 bg-card shadow-2xs"
                      : "border-border/80 bg-card/60 hover:bg-card",
                  )}
                >
                  <input
                    id={roleId}
                    type="radio"
                    name="invite-role"
                    checked={checked}
                    className="mt-1 size-4 shrink-0 accent-leaf"
                    onChange={() => setInviteRole(role)}
                  />
                  <span className="flex min-w-0 flex-col">
                    <strong className="font-semibold text-foreground">
                      {roleTitle}
                    </strong>
                    <small className="text-xs text-muted-foreground">
                      {roleDesc}
                    </small>
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
        <div>
          <Button
            type="submit"
            variant="secondary"
            className="w-fit"
            disabled={busy}
          >
            {t.inviteMember}
          </Button>
        </div>
      </form>
    </Card>
  );
}
