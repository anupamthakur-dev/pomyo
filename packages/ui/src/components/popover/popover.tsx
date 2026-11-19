
"use client";

import {
  type ComponentProps,
} from "react";
import * as PopoverPrimitive from "@radix-ui/react-popover";

import { cn } from "../../lib/cn";

export const Popover = PopoverPrimitive.Root;
export const PopoverTrigger = PopoverPrimitive.Trigger;
export const PopoverAnchor = PopoverPrimitive.Anchor;
export const PopoverClose = PopoverPrimitive.Close;

export interface PopoverContentProps
  extends ComponentProps<typeof PopoverPrimitive.Content> {}

export function PopoverContent({
  className,
  align = "center",
  sideOffset = 8,
  children,
  ...props
}: PopoverContentProps) {
  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Content
        data-slot="popover-content"
        align={align}
        sideOffset={sideOffset}
        className={cn(
          "z-50 w-72",
          "rounded-popover border border-border",
          "bg-surface p-4 text-foreground",
          "shadow-lg outline-none",
          "data-[state=open]:animate-in",
          "data-[state=closed]:animate-out",
          className
        )}
        {...props}
      >
        {children}
      </PopoverPrimitive.Content>
    </PopoverPrimitive.Portal>
  );
}

export function PopoverArrow({
  className,
  ...props
}: ComponentProps<typeof PopoverPrimitive.Arrow>) {
  return (
    <PopoverPrimitive.Arrow
      className={cn("fill-surface", className)}
      {...props}
    />
  );
}
