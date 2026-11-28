import { Tooltip } from "@base-ui/react/tooltip";
import { Languages, LogOut } from "lucide-react";
import type { ReactElement } from "react";
import { Link } from "react-router-dom";
import { FridgeLogo } from "@/components/FridgeLogo";
import type { SessionUser } from "@/features/auth/auth-client";
import { words } from "@/i18n/words";
import type { Language } from "@/lib/types";

function ToolbarHint({
  label,
  control,
}: {
  label: string;
  control: ReactElement;
}) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger render={control} aria-label={label} />
      <Tooltip.Portal>
        <Tooltip.Positioner side="bottom" sideOffset={6} className="z-50">
          <Tooltip.Popup className="max-w-[min(16rem,calc(100vw-1.5rem))] rounded-md bg-primary px-2.5 py-1.5 text-xs font-medium text-primary-foreground shadow-md">
            {label}
          </Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

export function AppHeader({
  user,
  language,
  onLanguageChange,
  onSignOut,
}: {
  user: SessionUser | null | undefined;
  language: Language;
  onLanguageChange: () => void;
  onSignOut: () => Promise<void>;
}) {
  const t = words[language];
  const th = language === "th";
  const initial = (user?.name || user?.email || "F").slice(0, 1).toUpperCase();
  const iconButtonClass =
    "inline-grid size-11 shrink-0 cursor-pointer place-items-center rounded-lg border-0 bg-transparent p-0 text-foreground transition-colors hover:bg-secondary focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ring";

  return (
    <header className="sticky top-0 z-30 w-full border-b border-border/80 bg-background/95 backdrop-blur-sm">
      <div className="mx-auto flex min-h-14 w-full max-w-5xl items-center justify-between gap-2 px-4 py-2 sm:min-h-16 sm:px-6">
        <Link
          to="/fridges"
          className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg text-base font-bold tracking-tight whitespace-nowrap text-foreground no-underline sm:gap-2.5 sm:text-lg"
          aria-label="FoodWarden"
        >
          <FridgeLogo />
          <span>FoodWarden</span>
        </Link>
        <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
          <Tooltip.Provider>
            <ToolbarHint
              label={th ? "เปลี่ยนเป็นภาษาอังกฤษ" : "Switch to Thai"}
              control={
                <button
                  className={iconButtonClass}
                  type="button"
                  onClick={onLanguageChange}
                >
                  <Languages size={21} aria-hidden="true" />
                </button>
              }
            />
            {user && (
              <>
                <ToolbarHint
                  label={
                    th
                      ? "บัญชีและการแจ้งเตือนของฉัน"
                      : "My account and notifications"
                  }
                  control={
                    <Link
                      className="group/account inline-grid size-11 shrink-0 place-items-center rounded-full no-underline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ring"
                      to="/me"
                    >
                      <span
                        className="grid size-9 place-items-center rounded-full bg-lime text-sm font-bold text-lime-foreground transition-all group-hover/account:brightness-95"
                        aria-hidden="true"
                      >
                        {initial}
                      </span>
                    </Link>
                  }
                />
                <ToolbarHint
                  label={t.signOut}
                  control={
                    <button
                      className={iconButtonClass}
                      type="button"
                      onClick={() => void onSignOut()}
                    >
                      <LogOut size={21} aria-hidden="true" />
                    </button>
                  }
                />
              </>
            )}
          </Tooltip.Provider>
        </div>
      </div>
    </header>
  );
}
