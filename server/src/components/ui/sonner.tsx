import {
  CircleCheckIcon,
  InfoIcon,
  Loader2Icon,
  OctagonXIcon,
  TriangleAlertIcon,
} from "lucide-react";

import { Toaster as Sonner, type ToasterProps } from "sonner";

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="light"
      richColors={false}
      position="bottom-center"
      className="toaster group font-sans!"
      icons={{
        success: <CircleCheckIcon className="size-5 shrink-0 text-lime" />,
        info: <InfoIcon className="size-5 shrink-0 text-lime" />,
        warning: <TriangleAlertIcon className="size-5 shrink-0 text-soon" />,
        error: <OctagonXIcon className="size-5 shrink-0 text-[#FF8A75]" />,
        loading: (
          <Loader2Icon className="size-5 shrink-0 animate-spin text-lime" />
        ),
      }}
      toastOptions={{
        style: {
          background: "var(--dark)",
          color: "var(--on-dark)",
          border: "1px solid transparent",
          borderRadius: "var(--radius)",
          fontFamily: "var(--font-sans)",
        },
        actionButtonStyle: {
          background: "var(--lime)",
          color: "var(--lime-ink)",
          fontFamily: "var(--font-sans)",
          fontWeight: 700,
          minHeight: "38px",
          paddingInline: "16px",
          borderRadius: "6px",
        },
        cancelButtonStyle: {
          background: "rgba(255, 255, 255, 0.16)",
          color: "var(--on-dark)",
          fontFamily: "var(--font-sans)",
          fontWeight: 600,
          minHeight: "38px",
          paddingInline: "14px",
          borderRadius: "6px",
        },
        classNames: {
          toast:
            "font-sans! rounded-lg! border-0! bg-primary! text-primary-foreground! px-5! py-2.5! shadow-md! font-medium! gap-3!",
          title:
            "font-sans! text-[0.95rem]! font-semibold! text-primary-foreground!",
          description: "font-sans! text-[0.85rem]! text-on-dark-accent!",
          actionButton:
            "font-sans! rounded-md! bg-lime! text-lime-foreground! min-h-[38px]! px-4! font-bold!",
          cancelButton:
            "font-sans! rounded-md! bg-white/15! text-primary-foreground! min-h-[38px]! px-3.5!",
        },
      }}
      style={
        {
          fontFamily: "var(--font-sans)",
          "--normal-bg": "var(--dark)",
          "--normal-text": "var(--on-dark)",
          "--normal-border": "transparent",
          "--border-radius": "var(--radius)",
        } as React.CSSProperties
      }
      {...props}
    />
  );
};

export { Toaster };
