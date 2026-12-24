import { Cross } from "@nebutra/icons";
import { createContext, type ReactNode, useContext, useLayoutEffect, useRef } from "react";
import { cn } from "../../utils";
import { IconButton } from "./button";

// Native modal dialogs make the rest of the document inert, including overlays.
export const ModalHost = createContext<((dialog: HTMLDialogElement) => () => void) | null>(null);

// Keep the invoking element mounted until the dialog closes, including on Escape.
export function Modal({
  id,
  headingId,
  close,
  children,
  fullscreen = false,
  className,
}: {
  id?: string;
  headingId: string;
  close: () => void;
  children: (dismiss: () => void) => ReactNode;
  fullscreen?: boolean;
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
      data-fullscreen={fullscreen || undefined}
      className={cn(
        "ui-modal material-modal overflow-auto overscroll-contain p-0 text-fg",
        className,
      )}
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

export function ModalBody({ children }: { children: ReactNode }) {
  return <div className="grid gap-4 p-6 [&>p]:text-muted">{children}</div>;
}

export function ModalHeading({
  children,
  closeLabel,
  dismiss,
}: {
  children: ReactNode;
  closeLabel: string;
  dismiss: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      {children}
      <IconButton label={closeLabel} onClick={dismiss}>
        <Cross />
      </IconButton>
    </div>
  );
}

export function ModalActions({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-wrap justify-between gap-2 border-t border-line bg-canvas px-6 py-4">
      {children}
    </div>
  );
}
