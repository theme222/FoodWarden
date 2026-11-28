import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const alertVariants = cva(
  "relative flex w-full flex-col items-stretch justify-between gap-3 rounded-xl border px-4 py-3 text-base shadow-xs sm:flex-row sm:items-center [&_svg]:size-5 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "border-border bg-card text-card-foreground",
        destructive:
          "border-bad-border bg-bad-surface text-bad-ink [&_svg]:text-destructive",
        warning:
          "border-soon-border bg-soon-surface text-soon-ink [&_svg]:text-soon",
        success:
          "border-fresh-border bg-fresh-surface font-semibold text-fresh-ink [&_svg]:text-fresh",
        soft: "border-border bg-lime-soft text-lime-foreground",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

function Alert({
  className,
  variant,
  role = "alert",
  ...props
}: React.ComponentProps<"div"> & VariantProps<typeof alertVariants>) {
  return (
    <div
      data-slot="alert"
      role={role}
      className={cn(alertVariants({ variant }), className)}
      {...props}
    />
  );
}

function AlertTitle({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-title"
      className={cn("font-semibold tracking-tight", className)}
      {...props}
    />
  );
}

function AlertDescription({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-description"
      className={cn(
        "min-w-0 flex-1 text-[0.96rem] leading-snug font-medium",
        className,
      )}
      {...props}
    />
  );
}

export { Alert, AlertTitle, AlertDescription };
