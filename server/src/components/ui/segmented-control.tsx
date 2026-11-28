import { cn } from "@/lib/utils";

interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  shortLabel?: string;
  ariaLabel?: string;
}

export const segmentedControlClass =
  "inline-flex min-h-10 max-w-full flex-nowrap items-center gap-1 rounded-lg border border-border bg-secondary p-1 max-md:min-h-11 pointer-coarse:min-h-11";

export const segmentedItemClass =
  "inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-md border-0 bg-transparent px-3 text-sm font-semibold whitespace-nowrap text-muted-foreground no-underline transition-[background-color,color,box-shadow] outline-none hover:text-foreground focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ring aria-[pressed=true]:bg-card aria-[pressed=true]:text-foreground aria-[pressed=true]:shadow-xs aria-[current=page]:bg-card aria-[current=page]:text-foreground aria-[current=page]:shadow-xs max-md:h-9 max-md:px-2.5 pointer-coarse:h-9";

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  className,
}: {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (next: T) => void;
  ariaLabel: string;
  className?: string;
}) {
  return (
    <fieldset className={cn(segmentedControlClass, "m-0", className)}>
      <legend className="sr-only">{ariaLabel}</legend>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            className={segmentedItemClass}
            aria-pressed={active}
            aria-label={option.ariaLabel ?? option.label}
            onClick={() => {
              if (!active) onChange(option.value);
            }}
          >
            {option.shortLabel ?? option.label}
          </button>
        );
      })}
    </fieldset>
  );
}
