import { cn } from "@/lib/utils";

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  shortLabel?: string;
  ariaLabel?: string;
}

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
    <fieldset className={cn("seg-control border-0 m-0", className)}>
      <legend className="sr-only">{ariaLabel}</legend>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            className="seg-btn"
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
