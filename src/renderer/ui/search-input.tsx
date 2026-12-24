import { Cross, MagnifyingGlass } from "@nebutra/icons";
import { type ComponentProps, useRef } from "react";
import { cn } from "../../utils";
import { IconButton } from "./button";
import type { ControlSize } from "./control-size";

type SearchProps = Omit<ComponentProps<"input">, "onChange" | "value" | "type"> & {
  value: string;
  onChange: (query: string) => void;
  shortcut?: string;
  controlSize?: ControlSize;
};
export function SearchInput({
  value,
  onChange,
  shortcut,
  controlSize = "medium",
  className,
  ...props
}: SearchProps) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div
      className={cn("ui-search ui-field relative flex items-center p-0", className)}
      data-size={controlSize}
    >
      <MagnifyingGlass className="pointer-events-none absolute left-3" aria-hidden="true" />
      <input
        ref={ref}
        className="h-full min-w-0 flex-1 text-fg"
        type="search"
        value={value}
        onChange={(e) => onChange(e.currentTarget.value)}
        {...props}
      />
      {value ? (
        <IconButton
          label="Clear search"
          className="mr-1.5"
          onClick={() => {
            onChange("");
            ref.current?.focus();
          }}
        >
          <Cross />
        </IconButton>
      ) : (
        shortcut && <kbd className="pointer-events-none absolute right-2">{shortcut}</kbd>
      )}
    </div>
  );
}
