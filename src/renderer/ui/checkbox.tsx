import { Check } from "@nebutra/icons";
import type { ComponentProps } from "react";
import { cn } from "../../utils";

export function Checkbox({ children, className, ...props }: ComponentProps<"input">) {
  return (
    <label className="ui-check flex cursor-pointer items-start gap-2.5">
      <span className="grid h-5 items-center">
        <input
          className={cn("size-4 appearance-none rounded-sm disabled:opacity-55", className)}
          {...props}
          type="checkbox"
        />
        <Check
          className="pointer-events-none justify-self-center text-surface transition-fade"
          size={12}
          aria-hidden="true"
        />
      </span>
      {children}
    </label>
  );
}
