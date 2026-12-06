import { Suspense } from "react";
import { Navigate, NavLink, Outlet, useLocation } from "react-router-dom";
import { Skeleton } from "@/components/ui/skeleton";
import {
  segmentedControlClass,
  segmentedItemClass,
} from "@/components/ui/segmented-control";
import { words } from "@/i18n/words";
import type { Language } from "@/lib/types";
import { cn } from "@/lib/utils";

export function MonitoringLayout({
  base,
  language,
}: {
  base: string;
  language: Language;
}) {
  const th = language === "th";
  const monitoring = base + "/monitoring";
  const { search } = useLocation();
  return (
    <div className="grid gap-3">
      <nav
        className={cn(segmentedControlClass, "w-fit")}
        aria-label={th ? "หน้าติดตามตู้เย็น" : "Monitoring views"}
      >
        <NavLink
          to={{ pathname: monitoring, search }}
          end
          className={cn(segmentedItemClass, "min-w-20")}
        >
          {th ? "กราฟ" : "Charts"}
        </NavLink>
        <NavLink
          to={{ pathname: monitoring + "/history", search }}
          end
          className={cn(segmentedItemClass, "min-w-20")}
        >
          {th ? "ประวัติ" : "History"}
        </NavLink>
      </nav>
      <Suspense
        fallback={
          <div className="grid gap-3">
            <output className="sr-only">{words[language].loading}</output>
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-56 w-full" />
          </div>
        }
      >
        <Outlet />
      </Suspense>
    </div>
  );
}

export function MonitoringRedirect({ to }: { to: string }) {
  const { search, hash } = useLocation();
  return <Navigate to={{ pathname: to, search, hash }} replace />;
}
