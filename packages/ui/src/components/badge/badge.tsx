
import {
  type HTMLAttributes,
  type ReactNode,
} from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../../lib/cn";

export const badgeVariants = cva(
  [
    "inline-flex w-fit shrink-0 items-center gap-1.5",
    "rounded-pill px-2.5 py-1",
    "font-body text-xs font-semibold leading-none",
    "whitespace-nowrap",
  ],
  {
    variants: {
      variant: {
        primary: "bg-primary text-primary-foreground",
        secondary: "bg-surface-muted text-foreground",
        accent: "bg-accent text-accent-foreground",
        outline: "border border-border text-foreground",
        success: "bg-success-foreground text-success",
        warning: "bg-warning-foreground text-warning",
        destructive: "bg-destructive-foreground text-destructive",
      },
      size: {
        sm: "px-2 py-0.5 text-[11px]",
        md: "px-2.5 py-1 text-xs",
        lg: "px-3 py-1.5 text-sm",
      },
    },
    defaultVariants: {
      variant: "secondary",
      size: "md",
    },
  }
);

export interface BadgeProps
  extends HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {
  leftIcon?: ReactNode;
}

export function Badge({
  className,
  variant,
  size,
  leftIcon,
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(badgeVariants({ variant, size }), className)}
      {...props}
    >
      {leftIcon}
      {children}
    </span>
  );
}
