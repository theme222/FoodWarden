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
      position="bottom-center"
      className="toaster group"
      icons={{
        success: <CircleCheckIcon className="size-5 text-lime" />,
        info: <InfoIcon className="size-5 text-lime" />,
        warning: <TriangleAlertIcon className="size-5 text-soon" />,
        error: <OctagonXIcon className="size-5 text-[#FF8A75]" />,
        loading: <Loader2Icon className="size-5 animate-spin text-lime" />,
      }}
      toastOptions={{
        classNames: {
          toast:
            "rounded-lg border-0 bg-primary text-primary-foreground px-5 py-2.5 shadow-md font-medium gap-3",
          title: "text-[0.95rem] font-semibold text-primary-foreground",
          description: "text-[0.85rem] text-on-dark-accent",
          actionButton:
            "!rounded-md !bg-lime !text-lime-foreground !min-h-[38px] !px-4 !font-bold",
          cancelButton:
            "!rounded-md !bg-white/15 !text-primary-foreground !min-h-[38px] !px-3.5",
        },
      }}
      style={
        {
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
