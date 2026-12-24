import type { ComponentProps } from "react";
import { cn } from "../../utils";

export type Tone = "gray" | "blue" | "green" | "amber" | "red" | "teal" | "purple" | "pink";

export function Badge({
  tone = "gray",
  size = "medium",
  className,
  ...props
}: ComponentProps<"span"> & { tone?: Tone; size?: "small" | "medium" }) {
  return (
    <span
      className={cn(
        "ui-badge text-button-12 inline-flex items-center justify-center rounded-full py-0.5",
        className,
      )}
      data-tone={tone}
      data-size={size}
      {...props}
    />
  );
}

export function StatusDot({ tone = "green" }: { tone?: Tone }) {
  return (
    <span
      aria-hidden="true"
      className="inline-block size-2 flex-none rounded-full bg-(--dot)"
      data-tone={tone}
    />
  );
}
