
import { type ComponentProps } from "react";
import { cn } from "../../lib/cn";

export interface TextareaProps
  extends ComponentProps<"textarea"> {
  invalid?: boolean;
}

export function Textarea({
  className,
  invalid = false,
  "aria-invalid": ariaInvalid,
  ...props
}: TextareaProps) {
  return (
    <textarea
      data-slot="textarea"
      aria-invalid={invalid || ariaInvalid || undefined}
      className={cn(
        "flex min-h-24 w-full resize-y",
        "rounded-input border border-border bg-surface",
        "px-3 py-2 font-body text-sm text-foreground",
        "placeholder:text-foreground-muted",
        "transition-[border-color,box-shadow] duration-200",
        "outline-none",
        "focus-visible:border-focus-ring",
        "focus-visible:ring-2 focus-visible:ring-focus-ring/20",
        "aria-invalid:border-destructive",
        "aria-invalid:focus-visible:ring-destructive/20",
        "disabled:cursor-not-allowed disabled:opacity-50",
        "motion-reduce:transition-none",
        className
      )}
      {...props}
    />
  );
}
