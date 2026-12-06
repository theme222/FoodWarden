import { cva } from "class-variance-authority";

export const buttonVariants = cva(
  "group/button inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg border border-transparent font-semibold whitespace-nowrap no-underline transition-all outline-none select-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50 motion-safe:active:not-aria-[haspopup]:translate-y-px [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        primary:
          "bg-primary text-primary-foreground shadow-xs hover:brightness-115 [&_svg]:text-lime",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-accent hover:text-accent-foreground",
        outline:
          "border-border bg-card text-foreground shadow-xs hover:bg-secondary",
        ghost: "bg-transparent text-foreground hover:bg-secondary",
        destructive:
          "bg-destructive text-destructive-foreground shadow-xs hover:brightness-110",
        softDanger:
          "border-bad-border bg-bad-surface/70 text-bad-ink hover:bg-bad-surface",
        softFresh:
          "border-fresh-border bg-fresh-surface/70 text-fresh-ink hover:bg-fresh-surface",
        dangerGhost: "bg-transparent text-bad-ink hover:bg-bad-soft",
        star: "bg-transparent text-star-on hover:bg-bad-soft hover:text-star-ink",
        hero: "bg-surface-contrast font-bold text-ink-strong shadow-xs hover:bg-lime hover:text-lime-foreground",
        heroGhost:
          "bg-surface-contrast/15 font-bold text-primary-foreground shadow-xs hover:bg-surface-contrast/25",
        take: "bg-take text-white shadow-xs hover:bg-take-hover [&_svg]:text-white",
        link: "h-auto rounded-none bg-transparent px-0 text-destructive underline underline-offset-4 hover:opacity-80",
      },
      size: {
        sm: "h-9 px-3 text-sm max-md:h-11 pointer-coarse:h-11",
        default: "h-10 px-4 text-sm max-md:h-11 pointer-coarse:h-11",
        lg: "h-12 px-5 text-base",
        wrap: "h-auto min-h-10 px-3 py-2 text-sm whitespace-normal",
        wrapLg: "h-auto min-h-13 px-5 py-3 text-base whitespace-normal",
        icon: "size-10 max-md:size-11 pointer-coarse:size-11 [&_svg]:size-5",
      },
    },
    defaultVariants: {
      variant: "secondary",
      size: "default",
    },
  },
);
