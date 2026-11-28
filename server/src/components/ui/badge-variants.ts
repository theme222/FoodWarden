import { cva } from "class-variance-authority";

export const badgeVariants = cva(
  "inline-flex w-fit shrink-0 items-center justify-center gap-1.5 rounded-md border border-transparent px-3 py-1 text-xs leading-[1.4] font-semibold whitespace-nowrap [&>svg]:pointer-events-none [&>svg]:size-3.5",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground",
        secondary: "bg-secondary text-secondary-foreground",
        outline: "border-border bg-transparent text-foreground",
        destructive: "border-bad-border bg-bad-surface text-bad-ink",
        lime: "bg-lime text-lime-foreground",
        fresh: "border-fresh-border bg-fresh-surface text-fresh-ink",
        soon: "bg-soon-pill text-soon-foreground",
        expired: "border-bad-border bg-bad-surface text-bad-ink",
        neutral: "bg-secondary text-muted-foreground",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);
