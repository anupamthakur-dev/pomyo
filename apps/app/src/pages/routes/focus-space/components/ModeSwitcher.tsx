import { useId } from "react";
import { cn } from "../../../../../../../packages/ui/src/lib/cn";


type ModeOption<T extends string> = {
  value: T;
  label: string;
};

type ModeSwitcherProps<T extends string> = {
  modes: readonly ModeOption<T>[];
  value: T;
  onValueChange: (mode: T) => void;
  disabled?: boolean;
  className?: string;
};

export function ModeSwitcher<T extends string>({
  modes,
  value,
  onValueChange,
  disabled = false,
  className,
}: ModeSwitcherProps<T>) {
  const groupName = useId();

  return (
  <fieldset
    disabled={disabled}
    className={cn("m-0 inline-flex min-w-0 max-w-full disabled:opacity-50", className)}
  >
    <legend className="sr-only">Timer mode</legend>

    <div className="mode-switcher relative isolate inline-flex min-w-0 items-center gap-0.5 rounded-full border border-current/10 bg-surface-muted p-1">
      {modes.map((mode) => (
        <label key={mode.value} className="mode-switcher__option relative min-w-0">
          <input
            type="radio"
            name={groupName}
            value={mode.value}
            checked={value === mode.value}
            onChange={() => onValueChange(mode.value)}
            className="peer sr-only"
          />

          <span
            className={cn(
              "mode-switcher__label inline-flex cursor-pointer items-center justify-center",
              "whitespace-nowrap rounded-full px-3 py-1.5 text-xs sm:px-4 sm:py-2",
              "peer-checked:font-semibold peer-disabled:cursor-default",
              "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2",
              "peer-focus-visible:outline-current",
            )}
          >
            {mode.label}
          </span>
        </label>
      ))}

      <span
        aria-hidden="true"
        className="mode-switcher__pill pointer-events-none absolute -z-10 rounded-full bg-surface shadow-sm"
      />
    </div>
  </fieldset>
);
}