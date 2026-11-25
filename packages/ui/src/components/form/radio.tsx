import { forwardRef, type ComponentPropsWithoutRef } from "react";
import { cn } from "../../lib/cn";

export type RadioProps = ComponentPropsWithoutRef<"input">;

export const Radio = forwardRef<HTMLInputElement, RadioProps>(
  ({ className, type: _type, ...props }, ref) => {
    return (
      <input
        ref={ref}
        type="radio"
       className={cn("pomyo-radio", className)}
        {...props}
      />
    );
  },
);

Radio.displayName = "Radio";