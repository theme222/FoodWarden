import * as React from "react";
import { badgeVariants } from "./badge-variants";
import { type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

function Badge({
  className,
  variant = "default",
  size = "default",
  ...props
}: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return (
    <span
      data-slot="badge"
      data-variant={variant}
      data-size={size}
      className={cn(badgeVariants({ variant, size }), className)}
      {...props}
    />
  );
}

export { Badge };
