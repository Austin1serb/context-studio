import { Check, ChevronDown, ChevronRight, Cross, MagnifyingGlass } from "@nebutra/icons";
import {
  type ComponentProps,
  createContext,
  type ReactNode,
  useContext,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

type Size = "small" | "medium" | "large";
export type Tone = "gray" | "blue" | "green" | "amber" | "red" | "teal" | "purple" | "pink";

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
  size = "medium",
  className = "",
  ...props
}: ComponentProps<"span"> & { tone?: Tone; size?: "small" | "medium" }) {
  return <span className={`ui-badge ${className}`} data-tone={tone} data-size={size} {...props} />;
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
  controlSize = "medium",
  className = "",
  ...props
}: SearchProps) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div className={`ui-search ui-field ${className}`} data-size={controlSize}>
      <MagnifyingGlass aria-hidden="true" />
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
          <Cross />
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
export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Record<T, string>;
  value: T;
  onChange: (value: T) => void;
}) {
  const name = useId();
  return (
    <fieldset className="ui-choice ui-segments" aria-label={label}>
      {(Object.keys(options) as T[]).map((key) => (
        <label key={key}>
          <input
            type="radio"
            name={name}
            value={key}
            checked={key === value}
            onChange={() => onChange(key)}
          />
          {options[key]}
        </label>
      ))}
    </fieldset>
  );
}

export function Spinner({ label = "Loading" }: { label?: string }) {
  return <span className="ui-spinner" role="img" aria-label={label} title={label} />;
}

// Native modal dialogs make the rest of the document inert, including overlays.
export const ModalHost = createContext<((dialog: HTMLDialogElement) => () => void) | null>(null);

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
  children: (dismiss: () => void) => ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const register = useContext(ModalHost);
  useLayoutEffect(() => {
    const dialog = ref.current;
    const trigger = document.activeElement;
    if (!dialog) return;
    dialog.showModal();
    const unregister = register?.(dialog);
    return () => {
      unregister?.();
      dialog.close();
      if (trigger instanceof HTMLElement) trigger.focus({ preventScroll: true });
    };
  }, [register]);
  async function dismiss() {
    const dialog = ref.current;
    if (!dialog?.open || dialog.hasAttribute("data-closing")) return;
    dialog.setAttribute("data-closing", "");
    dialog.inert = true;
    // Keep the native top layer and its focus trap until exit finishes.
    await Promise.allSettled(dialog.getAnimations().map((animation) => animation.finished));
    if (dialog.open) close();
  }
  return (
    <dialog
      id={id}
      ref={ref}
      className={`ui-modal material-modal ${className}`}
      aria-labelledby={headingId}
      onCancel={(event) => {
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        void dismiss();
      }}
    >
      {children(() => void dismiss())}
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
      <h2 className="text-heading-24">{title}</h2>
      {description && <p className="text-copy-14">{description}</p>}
      {children}
    </div>
  );
}

export function Collapse({
  open,
  id,
  children,
}: {
  open: boolean;
  id?: string;
  children: ReactNode;
}) {
  return (
    <div id={id} className="ui-disclosure-body" inert={!open} aria-hidden={!open}>
      <div>{children}</div>
    </div>
  );
}

export function Disclosure({
  open,
  toggle,
  summary,
  chevron = true,
  actions,
  children,
}: {
  open: boolean;
  toggle: () => void;
  summary: ReactNode;
  chevron?: boolean;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const id = useId();
  // Large editor fields are created on first use. Keep their selection and size on close.
  const [visited, setVisited] = useState(open);
  return (
    <>
      <div className="ui-disclosure-head">
        <button
          type="button"
          className="ui-disclosure-trigger"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => {
            setVisited(true);
            toggle();
          }}
        >
          {chevron && <ChevronRight size={16} aria-hidden="true" className="ui-chevron" />}
          {summary}
        </button>
        {actions}
      </div>
      <Collapse id={id} open={open}>
        {(visited || open) && children}
      </Collapse>
    </>
  );
}

export function UsageMeter({ percent }: { percent: number }) {
  return (
    <meter
      className="ui-usage-meter"
      aria-label="Estimated context usage"
      min={0}
      max={100}
      value={percent}
    />
  );
}
