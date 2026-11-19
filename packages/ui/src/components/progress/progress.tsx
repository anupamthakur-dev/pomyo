
"use client";

import { type ComponentProps } from "react";
import * as ProgressPrimitive from "@radix-ui/react-progress";

import { cn } from "../../lib/cn";

export interface ProgressProps
  extends ComponentProps<typeof ProgressPrimitive.Root> {
  indicatorClassName?: string;
}

export function Progress({
  className,
  indicatorClassName,
  value = 0,
  max = 100,
  ...props
}: ProgressProps) {
  const safeMax = Number.isFinite(max) && max > 0 ? max : 100;
  const safeValue =
    value === null || !Number.isFinite(value)
      ? null
      : Math.min(Math.max(value, 0), safeMax);

  const percentage =
    safeValue === null ? 0 : (safeValue / safeMax) * 100;

  return (
    <ProgressPrimitive.Root
      data-slot="progress"
      value={safeValue}
      max={safeMax}
      className={cn(
        "relative h-2 w-full overflow-hidden",
        "rounded-full bg-surface-muted",
        className
      )}
      {...props}
    >
      <ProgressPrimitive.Indicator
        data-slot="progress-indicator"
        className={cn(
          "block h-full w-full rounded-full",
          "bg-primary transition-transform duration-300",
          "motion-reduce:transition-none",
          indicatorClassName
        )}
        style={{
          transform: `translateX(-${100 - percentage}%)`,
        }}
      />
    </ProgressPrimitive.Root>
  );
}
