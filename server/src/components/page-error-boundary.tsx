import { Component } from "react";
import type { ReactNode } from "react";
import type { Language } from "@/lib/types";
import { StatusAlert } from "./status-alert";
import { Button } from "./ui/button";

export class PageErrorBoundary extends Component<
  { language: Language; resetKey?: string; children: ReactNode },
  { failed: boolean; prevResetKey?: string }
> {
  override state: { failed: boolean; prevResetKey?: string } = {
    failed: false,
    prevResetKey: this.props.resetKey,
  };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  static getDerivedStateFromProps(
    props: { resetKey?: string },
    state: { failed: boolean; prevResetKey?: string },
  ) {
    if (props.resetKey === state.prevResetKey) return null;
    return { failed: false, prevResetKey: props.resetKey };
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    const th = this.props.language === "th";
    return (
      <StatusAlert
        action={
          <Button type="button" onClick={() => window.location.reload()}>
            {th ? "โหลดหน้าใหม่" : "Reload page"}
          </Button>
        }
      >
        {th ? "หน้านี้แสดงผลไม่สำเร็จ" : "This page could not be displayed."}
      </StatusAlert>
    );
  }
}
