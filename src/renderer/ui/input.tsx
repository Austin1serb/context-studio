import type { ComponentProps } from "react";
import type { ControlSize } from "./control-size";

export function Input({
  controlSize = "medium",
  className = "",
  ...props
}: ComponentProps<"input"> & { controlSize?: ControlSize }) {
  return <input className={`ui-field ${className}`} data-size={controlSize} {...props} />;
}
