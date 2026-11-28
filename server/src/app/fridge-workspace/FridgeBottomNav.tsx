import { useRef, useState, type PointerEvent } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import type { WorkspaceNavItem } from "./nav-items";

export function FridgeBottomNav({
  fridgeName,
  navItems,
}: {
  fridgeName: string;
  navItems: WorkspaceNavItem[];
}) {
  const navigate = useNavigate();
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
    const destination = gesture.current.dragging ? targetAt(event) : undefined;
    clearGesture(event);
    if (destination) void navigate(destination);
  }

  return (
    <nav
      className="bnav"
      aria-label={fridgeName}
      data-previewing={preview !== null ? "" : undefined}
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
          >
            <span className="bnav-ic" aria-hidden="true">
              <Icon size={20} />
            </span>
            <span className="bnav-label">{item.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );
}
