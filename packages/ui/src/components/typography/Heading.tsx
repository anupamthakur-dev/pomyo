import { forwardRef, type ComponentPropsWithoutRef } from "react";
import {cn} from "../../lib/cn";

type HeadingTag = "h1" | "h2" | "h3" | "h4" | "h5" | "h6";
type HeadingSize = "page" | "section" | "title";

export type HeadingProps = ComponentPropsWithoutRef<"h2"> & {
  as?: HeadingTag;
  size?: HeadingSize;
};

const sizeClasses = {
  page: "text-3xl leading-tight tracking-tight sm:text-4xl",
  section: "text-xl leading-tight tracking-tight sm:text-2xl",
  title: "text-base leading-snug sm:text-lg",
} satisfies Record<HeadingSize, string>;

const defaultSize = {
  h1: "page",
  h2: "section",
  h3: "title",
  h4: "title",
  h5: "title",
  h6: "title",
} satisfies Record<HeadingTag, HeadingSize>;

export const Heading = forwardRef<HTMLHeadingElement, HeadingProps>(
  function Heading({ as: Tag = "h2", size, className, ...props }, ref) {
    return (
      <Tag
        {...props}
        ref={ref}
        className={cn(
          "font-semibold",
          sizeClasses[size ?? defaultSize[Tag]],
          className,
        )}
      />
    );
  },
);