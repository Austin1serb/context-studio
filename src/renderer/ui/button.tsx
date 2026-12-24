import type { ComponentProps } from "react";
import { cn } from "../../utils";
import type { ControlSize } from "./control-size";

type ButtonProps = ComponentProps<"button"> & {
  variant?: "primary" | "secondary" | "tertiary" | "danger";
  size?: ControlSize;
};
export function Button({
  variant = "secondary",
  size = "medium",
  className,
  ...props
}: ButtonProps) {
  return (
    <button
      type="button"
      data-size={size}
      data-variant={variant}
      className={cn("ui-button inline-flex items-center font-medium whitespace-nowrap", className)}
      {...props}
    />
  );
}

export function IconButton({ label, className, ...props }: ButtonProps & { label: string }) {
  return (
    <Button
      variant="tertiary"
      size="small"
      aria-label={label}
      title={label}
      className={cn("ui-icon w-(--control-height) flex-none p-0", className)}
      {...props}
    />
  );
}
