import type { ComponentPropsWithoutRef, ElementType, ReactNode } from "react";
import {cn} from "../../lib/cn";

type LinkProps<T extends ElementType> = {
  as?: T;
  icon?: ReactNode;
  iconPosition?: "start" | "end";
  children?: ReactNode;
  className?: string;
} & Omit<
  ComponentPropsWithoutRef<NoInfer<T>>,
  "as" | "icon" | "iconPosition" | "children" | "className"
>;

const focusClasses =
  "focus-visible:outline-2 focus-visible:outline-offset-2 " +
  "focus-visible:outline-(--pomyo-focus-ring)";

function LinkIcon({ children }: { children: ReactNode }) {
  return (
    <span aria-hidden="true" className="inline-flex shrink-0">
      {children}
    </span>
  );
}

export function NavAnchor<T extends ElementType = "a">({
  as,
  icon,
  iconPosition = "start",
  children,
  className,
  ...props
}: LinkProps<T>) {
  const Component = as ?? "a";

  return (
    <Component
      {...props}
      className={cn(
        "inline-flex min-h-11 items-center justify-center gap-2",
        "whitespace-nowrap text-sm font-medium no-underline transition-colors",
        "text-foreground-muted",
        "hover:text-foreground",
        "aria-[current=page]:text-foreground",
        icon && children == null && "min-w-11",
        focusClasses,
        className,
      )}
    >
      {icon && iconPosition === "start" && <LinkIcon>{icon}</LinkIcon>}
      {children}
      {icon && iconPosition === "end" && <LinkIcon>{icon}</LinkIcon>}
    </Component>
  );
}

export function TextLink<T extends ElementType = "a">({
  as,
  icon,
  iconPosition = "start",
  children,
  className,
  ...props
}: LinkProps<T>) {
  const Component = as ?? "a";

  return (
    <Component
      {...props}
      className={cn(
        "text-(--pomyo-link) underline underline-offset-4",
        "transition-colors hover:text-(--pomyo-link-hover)",
        icon && "inline-flex items-center gap-1.5",
        focusClasses,
        className,
      )}
    >
      {icon && iconPosition === "start" && <LinkIcon>{icon}</LinkIcon>}
      {children}
      {icon && iconPosition === "end" && <LinkIcon>{icon}</LinkIcon>}
    </Component>
  );
}