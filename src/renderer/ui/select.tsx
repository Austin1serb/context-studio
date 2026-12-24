import { ChevronDown } from "@nebutra/icons";
import type { ComponentProps } from "react";
import { cn } from "../../utils";
import type { ControlSize } from "./control-size";

export function Select({
  controlSize = "medium",
  className,
  ...props
}: ComponentProps<"select"> & { controlSize?: ControlSize }) {
  return (
    <div className="ui-select relative flex min-w-0">
      <select
        data-size={controlSize}
        className={cn("ui-field appearance-none pr-7.5 text-ellipsis", className)}
        {...props}
      />
      <ChevronDown
        className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-muted"
        size={14}
        aria-hidden="true"
      />
    </div>
  );
}
