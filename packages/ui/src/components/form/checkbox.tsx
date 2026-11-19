
"use client";

import { type ComponentProps } from "react";
import * as CheckboxPrimitive from "@radix-ui/react-checkbox";
import { Check, Minus } from "lucide-react";

import { cn } from "../../lib/cn";

export type CheckboxProps =
  ComponentProps<typeof CheckboxPrimitive.Root>;

export function Checkbox({
  className,
  ...props
}: CheckboxProps) {
  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox"
      className={cn(
        "peer flex size-5 shrink-0 items-center justify-center",
        "rounded-sm border border-border",
        "bg-surface text-primary-foreground",
        "transition-colors duration-200",
        "data-[state=checked]:border-primary",
        "data-[state=checked]:bg-primary",
        "data-[state=indeterminate]:border-primary",
        "data-[state=indeterminate]:bg-primary",
        "focus-visible:outline-none",
        "focus-visible:ring-2 focus-visible:ring-focus-ring",
        "focus-visible:ring-offset-2",
        "disabled:cursor-not-allowed disabled:opacity-50",
        "motion-reduce:transition-none",
        "group",
        className
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator
  className="flex items-center justify-center"
>
  <Check className="size-3.5 group-data-[state=indeterminate]:hidden" />
  <Minus className="hidden size-3.5 group-data-[state=indeterminate]:block" />
</CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );
}
