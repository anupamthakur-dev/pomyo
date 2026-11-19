import { type ComponentProps } from "react";
import { cn } from "../../lib/cn";

export type LabelProps = ComponentProps<"label">;

export function Label({
  className,
  ...props
}: LabelProps) {
  return (
    <label
      data-slot="label"
      className={cn(
        "font-body text-sm font-medium text-foreground",
        "peer-disabled:cursor-not-allowed",
        "peer-disabled:opacity-50",
        className
      )}
      {...props}
    />
  );
}