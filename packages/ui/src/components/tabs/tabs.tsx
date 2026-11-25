"use client";
import { type ComponentProps } from "react";
import * as TabsPrimitive from "@radix-ui/react-tabs";

import { cn } from "../../lib/cn";
import "./tabs.css";

export const Tabs = TabsPrimitive.Root;

export function TabsList({
  className,
  ...props
}: ComponentProps<typeof TabsPrimitive.List>) {
  return (
    <TabsPrimitive.List
      {...props}
      data-slot="tabs-list"
      className={cn(
        "relative isolate inline-flex h-11 w-fit items-center gap-1",
        "rounded-lg bg-surface-muted p-1",
        className,
      )}
    />
  );
}

export function TabsTrigger({
  className,
  ...props
}: ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      {...props}
      data-slot="tabs-trigger"
      className={cn(
        "relative z-10 inline-flex h-full flex-1 items-center justify-center",
        "whitespace-nowrap rounded-md px-4",
        "font-body text-sm font-medium text-foreground-muted",
        "transition-colors duration-200 motion-reduce:transition-none",
        "data-[state=active]:text-foreground",
        "focus-visible:outline-2 focus-visible:outline-offset-2",
"focus-visible:outline-focus-ring",
        "disabled:pointer-events-none disabled:opacity-50",
        className,
      )}
    />
  );
}

export function TabsContent({
  className,
  ...props
}: ComponentProps<typeof TabsPrimitive.Content>) {
  return (
    <TabsPrimitive.Content
      data-slot="tabs-content"
      className={cn(
        "mt-4 outline-none",
        "focus-visible:ring-2 focus-visible:ring-focus-ring",
        className
      )}
      {...props}
    />
  );
}
