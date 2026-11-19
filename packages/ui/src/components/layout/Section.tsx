import type { ComponentPropsWithoutRef } from "react";
import {cn} from "../../lib/cn";

const spacingClasses = {
  none: "",
  sm: "py-4 sm:py-6",
  md: "py-8 sm:py-12",
  lg: "py-12 sm:py-20",
};

export type SectionProps = ComponentPropsWithoutRef<"section"> & {
  spacing?: keyof typeof spacingClasses;
};

export function Section({
  spacing = "md",
  className,
  ...props
}: SectionProps) {
    return <section {...props} className={cn(spacingClasses[spacing], className)} />;
}