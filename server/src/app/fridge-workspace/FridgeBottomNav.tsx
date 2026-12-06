import { useRef, useState, type MouseEvent, type PointerEvent } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";
import type { WorkspaceNavItem } from "./nav-items";

export function FridgeBottomNav({
  fridgeName,
  navItems,
}: {
  fridgeName: string;
  navItems: WorkspaceNavItem[];
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const suppressClick = useRef(false);
  const gesture = useRef<{
    pointerId: number;
    x: number;
    y: number;
    dragging: boolean;
  } | null>(null);
  const [preview, setPreview] = useState<string | null>(null);

  function targetAt(event: PointerEvent<HTMLElement>) {
    const link = document
      .elementFromPoint(event.clientX, event.clientY)
      ?.closest<HTMLAnchorElement>("a[data-nav-target]");
    return link && event.currentTarget.contains(link)
      ? link.dataset.navTarget
      : undefined;
  }

  function startGesture(event: PointerEvent<HTMLElement>) {
    suppressClick.current = false;
    if (
      !event.isPrimary ||
      event.button !== 0 ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    gesture.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      dragging: false,
    };
  }

  function moveGesture(event: PointerEvent<HTMLElement>) {
    const current = gesture.current;
    if (!current || current.pointerId !== event.pointerId) return;
    if (!current.dragging) {
      const horizontal = Math.abs(event.clientX - current.x);
      const vertical = Math.abs(event.clientY - current.y);
      if (vertical > 8 && vertical >= horizontal) {
        gesture.current = null;
        return;
      }
      if (horizontal <= 8) return;
      current.dragging = true;
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    setPreview(targetAt(event) ?? null);
  }

  function clearGesture(event: PointerEvent<HTMLElement>) {
    if (gesture.current?.pointerId !== event.pointerId) return;
    gesture.current = null;
    setPreview(null);
  }

  function finishGesture(event: PointerEvent<HTMLElement>) {
    if (gesture.current?.pointerId !== event.pointerId) return;
    const wasDragging = gesture.current.dragging;
    const destination = wasDragging ? targetAt(event) : undefined;
    clearGesture(event);
    if (wasDragging) {
      suppressClick.current = true;
      if (destination && destination !== location.pathname) {
        void navigate(destination);
      }
    }
  }

  function handleClickCapture(event: MouseEvent<HTMLElement>) {
    if (!suppressClick.current) return;
    suppressClick.current = false;
    event.preventDefault();
    event.stopPropagation();
  }

  return (
    <nav
      data-slot="bottom-nav"
      className="sticky bottom-0 z-40 -mx-4 mt-auto shrink-0 touch-pan-y border-t border-border/90 bg-card/95 pb-safe-inset backdrop-blur-sm select-none touch-callout-none sm:-mx-6 md:hidden"
      aria-label={fridgeName}
      data-previewing={preview !== null ? "" : undefined}
      onClickCapture={handleClickCapture}
      onPointerDown={startGesture}
      onPointerMove={moveGesture}
      onPointerUp={finishGesture}
      onPointerCancel={clearGesture}
      onLostPointerCapture={(event) => {
        if (event.target === event.currentTarget) clearGesture(event);
      }}
      onPointerLeave={(event) => {
        if (!gesture.current?.dragging) clearGesture(event);
      }}
    >
      <div className="flex h-16 items-stretch px-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              data-nav-target={item.to}
              data-preview={preview === item.to ? "" : undefined}
              draggable={false}
              className={({ isActive }) => {
                const highlighted =
                  preview !== null ? preview === item.to : isActive;
                return cn(
                  "flex min-w-0 flex-1 touch-manipulation flex-col items-center justify-center gap-0.5 py-1.5 no-underline transition-colors touch-callout-none",
                  highlighted ? "text-foreground" : "text-muted-foreground",
                );
              }}
            >
              {({ isActive }) => {
                const highlighted =
                  preview !== null ? preview === item.to : isActive;
                return (
                  <>
                    <span
                      className={cn(
                        "grid h-7 w-11 place-items-center rounded-full transition-colors motion-reduce:transition-none",
                        highlighted && "bg-lime text-lime-foreground",
                      )}
                      aria-hidden="true"
                    >
                      <Icon size={20} />
                    </span>
                    <span className="block max-w-full truncate text-xs leading-normal font-semibold">
                      {item.label}
                    </span>
                  </>
                );
              }}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
