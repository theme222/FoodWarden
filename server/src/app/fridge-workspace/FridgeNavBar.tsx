import { ArrowLeft, RotateCcw } from "lucide-react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { buttonVariants } from "@/components/ui/button-variants";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { SocketConnectionState } from "@/features/fridges/useFridgeRoom";
import { words } from "@/i18n/words";
import type { Fridge, Language } from "@/lib/types";
import { cn } from "@/lib/utils";
import { connectionLabel, type WorkspaceNavItem } from "./nav-items";

export function FridgeNavBar({
  fridge,
  fridges,
  navItems,
  connectionState,
  onReconnect,
  language,
}: {
  fridge: Fridge;
  fridges: Fridge[];
  navItems: WorkspaceNavItem[];
  connectionState: SocketConnectionState;
  onReconnect: () => void;
  language: Language;
}) {
  const th = language === "th";
  const t = words[language];
  const navigate = useNavigate();
  const disconnected =
    connectionState === "reconnecting" || connectionState === "closed";
  const pillClass = cn(
    "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-xs font-semibold whitespace-nowrap transition-colors",
    connectionState === "live"
      ? "border-fresh-border bg-fresh-surface text-fresh-ink"
      : connectionState === "reconnecting"
        ? "cursor-pointer border-soon-border bg-soon-surface text-soon-ink hover:bg-soon-soft"
        : connectionState === "closed"
          ? "cursor-pointer border-bad-border bg-bad-surface text-bad-ink hover:bg-bad-soft"
          : "border-border bg-secondary text-muted-foreground",
  );
  const pillDot = (
    <span
      aria-hidden="true"
      className={cn(
        "size-2 shrink-0 rounded-full",
        connectionState === "live"
          ? "bg-fresh"
          : connectionState === "reconnecting"
            ? "bg-soon"
            : connectionState === "closed"
              ? "bg-destructive"
              : "bg-muted-foreground",
      )}
    />
  );

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-3 lg:flex-nowrap">
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 lg:flex-nowrap">
        <Link
          to="/fridges"
          className={cn(
            buttonVariants({ variant: "ghost", size: "sm" }),
            "shrink-0 gap-1.5 px-2 text-muted-foreground hover:text-foreground",
          )}
        >
          <ArrowLeft size={16} aria-hidden="true" />
          {th ? "ทุกตู้" : "All fridges"}
        </Link>
        {fridges.length > 1 && (
          <Select
            value={fridge.id}
            onValueChange={(next) => {
              if (next) void navigate(`/fridges/${encodeURIComponent(next)}`);
            }}
          >
            <SelectTrigger
              aria-label={t.fridgeName}
              className="max-w-[13rem] min-w-[6.5rem] flex-1 font-medium sm:max-w-[15rem] sm:min-w-28 sm:flex-initial"
            >
              <SelectValue className="block truncate">
                {fridge.name}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {fridges.map((entry) => (
                <SelectItem key={entry.id} value={entry.id}>
                  {entry.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <nav
          className="hidden min-w-0 items-center gap-1 overflow-x-auto md:flex"
          aria-label={fridge.name}
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    "inline-flex h-10 items-center gap-2 rounded-lg px-3 text-sm font-semibold whitespace-nowrap no-underline transition-colors",
                    isActive
                      ? "bg-accent text-accent-foreground"
                      : "text-muted-foreground hover:bg-secondary hover:text-foreground",
                  )
                }
              >
                <Icon size={18} aria-hidden="true" />
                {item.fullLabel}
              </NavLink>
            );
          })}
        </nav>
      </div>
      {disconnected ? (
        <button
          type="button"
          aria-live="polite"
          onClick={onReconnect}
          className={cn(pillClass, "max-md:h-11 pointer-coarse:h-11")}
        >
          {pillDot}
          <span>{connectionLabel(connectionState, language)}</span>
          <RotateCcw size={13} aria-hidden="true" />
        </button>
      ) : (
        <span aria-live="polite" className={pillClass}>
          {pillDot}
          <span>{connectionLabel(connectionState, language)}</span>
        </span>
      )}
    </div>
  );
}
