import type { ComponentPropsWithoutRef } from "react";
import { cn } from "../../lib/cn";
const sizeClasses = {
  default: "max-w-5xl",
  wide: "max-w-7xl",
  full: "max-w-none",
};

export type ContainerProps = ComponentPropsWithoutRef<"div"> & {
  size?: keyof typeof sizeClasses;
};

export function Container({
  size = "default",
  className,
  ...props
}: ContainerProps) {
  return <div {...props} className={cn("mx-auto w-full px-4 sm:px-6", sizeClasses[size], className)} />;
}