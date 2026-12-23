import { Check, ChevronDown, Cross, MagnifyingGlass, Moon, Sun } from "@nebutra/icons";
import { type ComponentProps, type ReactNode, useLayoutEffect, useRef } from "react";

type Size = "small" | "medium" | "large";
type Tone = "gray" | "blue" | "green" | "amber" | "red";

type ButtonProps = ComponentProps<"button"> & {
  variant?: "primary" | "secondary" | "tertiary" | "danger";
  size?: Size;
};
export function Button({
  variant = "secondary",
  size = "medium",
  className = "",
  ...props
}: ButtonProps) {
  return (
    <button
      type="button"
      data-size={size}
      data-variant={variant}
      className={`ui-button ${className}`}
      {...props}
    />
  );
}
export function IconButton({ label, className = "", ...props }: ButtonProps & { label: string }) {
  return (
    <Button
      variant="tertiary"
      size="small"
      aria-label={label}
      title={label}
      className={`ui-icon ${className}`}
      {...props}
    />
  );
}
export function Badge({
  tone = "gray",
  className = "",
  ...props
}: ComponentProps<"span"> & { tone?: Tone }) {
  return <span className={`ui-badge ${className}`} data-tone={tone} {...props} />;
}
export function StatusDot({ tone = "green" }: { tone?: Tone }) {
  return <span aria-hidden="true" className="ui-dot" data-tone={tone} />;
}

export function Input({
  controlSize = "medium",
  className = "",
  ...props
}: ComponentProps<"input"> & { controlSize?: Size }) {
  return <input className={`ui-field ${className}`} data-size={controlSize} {...props} />;
}

type SearchProps = Omit<ComponentProps<"input">, "onChange" | "value" | "type"> & {
  value: string;
  onChange: (query: string) => void;
  shortcut?: string;
  controlSize?: Size;
};
export function SearchInput({
  value,
  onChange,
  shortcut,
  controlSize = "small",
  className = "",
  ...props
}: SearchProps) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div className={`ui-search ui-field ${className}`} data-size={controlSize}>
      <MagnifyingGlass size={16} aria-hidden="true" />
      <input
        ref={ref}
        type="search"
        value={value}
        onChange={(e) => onChange(e.currentTarget.value)}
        {...props}
      />
      {value ? (
        <IconButton
          label="Clear search"
          onClick={() => {
            onChange("");
            ref.current?.focus();
          }}
        >
          <Cross size={14} />
        </IconButton>
      ) : (
        shortcut && <kbd>{shortcut}</kbd>
      )}
    </div>
  );
}

export function Select({
  controlSize = "medium",
  className = "",
  ...props
}: ComponentProps<"select"> & { controlSize?: Size }) {
  return (
    <div className="ui-select">
      <select data-size={controlSize} className={`ui-field ${className}`} {...props} />
      <ChevronDown size={14} aria-hidden="true" />
    </div>
  );
}

export function Checkbox({ children, ...props }: ComponentProps<"input">) {
  return (
    <label className="ui-check">
      <span>
        <input {...props} type="checkbox" />
        <Check size={12} aria-hidden="true" />
      </span>
      {children}
    </label>
  );
}
export function ThemeToggle({ dark, toggle }: { dark: boolean; toggle: () => void }) {
  return (
    <IconButton
      id="themeToggle"
      label={`Switch to ${dark ? "light" : "dark"} theme`}
      onClick={toggle}
    >
      {dark ? <Sun /> : <Moon />}
    </IconButton>
  );
}

// Keep the invoking element mounted until the dialog closes, including on Escape.
export function Modal({
  id,
  headingId,
  close,
  children,
  className = "",
}: {
  id?: string;
  headingId: string;
  close: () => void;
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    const trigger = document.activeElement;
    dialog?.showModal();
    return () => {
      dialog?.close();
      if (trigger instanceof HTMLElement) trigger.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      id={id}
      ref={ref}
      className={`ui-modal material-modal ${className}`}
      aria-labelledby={headingId}
      onCancel={close}
    >
      {children}
    </dialog>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  children,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <div className="ui-empty">
      {icon}
      <h2 className="text-heading-20">{title}</h2>
      {description && <p className="text-copy-14">{description}</p>}
      {children}
    </div>
  );
}
