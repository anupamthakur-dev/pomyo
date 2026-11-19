
import { type ComponentProps } from "react";
import { cn } from "../../lib/cn";

export type SwitchProps = Omit<
  ComponentProps<"input">,
  "type" | "role"
>;

export function Switch({
  className,
  ...props
}: SwitchProps) {
  return (
    <input
      type="checkbox"
      role="switch"
      data-slot="switch"
      className={cn(
        "relative inline-grid h-6 w-11 shrink-0",
        "cursor-pointer appearance-none items-center",
        "rounded-full border border-border",
        "bg-surface-muted",
        "transition-colors duration-200",
        "checked:border-primary checked:bg-primary",
        "before:pointer-events-none",
        "before:content-['']",
        "before:ml-0.5 before:size-4",
        "before:rounded-full before:bg-foreground",
        "before:transition-transform before:duration-200",
        "checked:before:translate-x-5",
        "checked:before:bg-primary-foreground",
        "focus-visible:outline-none",
        "focus-visible:ring-2 focus-visible:ring-focus-ring",
        "focus-visible:ring-offset-2",
        "focus-visible:ring-offset-background",
        "disabled:cursor-not-allowed",
        "disabled:opacity-50",
        "motion-reduce:transition-none",
        "motion-reduce:before:transition-none",
        className
      )}
      {...props}
    />
  );
}
