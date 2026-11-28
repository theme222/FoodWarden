import { ArrowLeft } from "lucide-react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import type { SocketConnectionState } from "@/features/fridges/useFridgeRoom";
import { words } from "@/i18n/words";
import type { Fridge, Language } from "@/lib/types";
import { connectionLabel, type WorkspaceNavItem } from "./nav-items";

export function FridgeNavBar({
  fridge,
  fridges,
  navItems,
  connectionState,
  showConnectionPill,
  language,
}: {
  fridge: Fridge;
  fridges: Fridge[];
  navItems: WorkspaceNavItem[];
  connectionState: SocketConnectionState;
  showConnectionPill: boolean;
  language: Language;
}) {
  const th = language === "th";
  const t = words[language];
  const navigate = useNavigate();

  return (
    <div className="fridge-bar">
      <div className="fridge-bar-left">
        <Link to="/fridges" className="fridge-back">
          <ArrowLeft size={16} aria-hidden="true" />
          {th ? "ทุกตู้" : "All fridges"}
        </Link>
        {fridges.length > 1 && (
          <select
            className="fridge-select"
            aria-label={t.fridgeName}
            value={fridge.id}
            onChange={(event) =>
              void navigate(
                `/fridges/${encodeURIComponent(event.target.value)}`,
              )
            }
          >
            {fridges.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.name}
              </option>
            ))}
          </select>
        )}
        <nav className="tabs" aria-label={fridge.name}>
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink key={item.to} to={item.to} end={item.end}>
                <Icon size={18} aria-hidden="true" />
                {item.fullLabel}
              </NavLink>
            );
          })}
        </nav>
      </div>
      {showConnectionPill && (
        <span className={`ws-pill ws-${connectionState}`} aria-live="polite">
          <span aria-hidden="true" />
          {connectionLabel(connectionState, language)}
        </span>
      )}
    </div>
  );
}
