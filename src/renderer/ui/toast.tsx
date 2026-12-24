import { Cross } from "@nebutra/icons";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { cn, tw } from "../../utils";
import { Button, IconButton } from "./button";
import { ModalHost } from "./modal";

interface ToastOptions {
  variant?: "default" | "success" | "warning" | "error";
  action?: { label: string; onClick: () => void };
  preserve?: boolean;
  duration?: number;
  blocking?: boolean;
  workspaceOnly?: boolean;
}

type Notice = ToastOptions & { id: number; message: string };
type Notify = (message: string, options?: ToastOptions) => () => void;
const ToastContext = createContext<Notify | null>(null);

export function useToast() {
  const notify = useContext(ToastContext);
  if (!notify) throw new Error("useToast requires a ToastProvider");
  return notify;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [notices, setNotices] = useState<Notice[]>([]);
  const [dialogs, setDialogs] = useState<HTMLDialogElement[]>([]);
  const [layer] = useState(() => {
    const node = document.createElement("div");
    node.className = tw(
      "ui-toast-layer m-0 overflow-visible border-0 bg-transparent p-0 text-inherit",
    );
    return node;
  });
  const next = useRef(0);
  const register = useCallback((dialog: HTMLDialogElement) => {
    setDialogs((list) => [...list, dialog]);
    return () => setDialogs((list) => list.filter((item) => item !== dialog));
  }, []);
  const remove = useCallback((id: number) => {
    setNotices((list) => list.filter((item) => item.id !== id));
  }, []);
  const notify = useCallback<Notify>(
    (message, options) => {
      const id = ++next.current;
      setNotices((list) => [...list, { id, message, ...options }]);
      return () => remove(id);
    },
    [remove],
  );
  const dialog = dialogs.at(-1);
  // Keep one portal so moving between dialogs doesn't restart the toast timers.
  // A manual popover escapes the dialog's transform while retaining its focus scope.
  useLayoutEffect(() => {
    layer.popover = dialog ? "manual" : null;
    (dialog ?? document.body).append(layer);
    if (dialog) layer.showPopover();
    // Reparenting reapplies @starting-style to cards that were already visible.
    for (const animation of layer.getAnimations({ subtree: true })) {
      if (animation instanceof CSSTransition) animation.finish();
    }
    return () => layer.remove();
  }, [dialog, layer]);

  return (
    <ToastContext.Provider value={notify}>
      <ModalHost.Provider value={register}>{children}</ModalHost.Provider>
      {createPortal(
        <ToastRegion
          notices={dialog ? notices.filter((item) => !item.workspaceOnly) : notices}
          remove={remove}
        />,
        layer,
      )}
    </ToastContext.Provider>
  );
}

function ToastRegion({ notices, remove }: { notices: Notice[]; remove: (id: number) => void }) {
  const region = useRef<HTMLElement>(null);
  const [paused, setPaused] = useState(false);
  const syncPause = () => setPaused(Boolean(region.current?.matches(":hover, :focus-within")));
  // Removing a focused dismiss button may not dispatch blur through React.
  useLayoutEffect(syncPause);
  return (
    <section
      ref={region}
      className="ui-toasts fixed z-10 flex flex-col"
      aria-label="Notifications"
      aria-live="polite"
      onMouseEnter={syncPause}
      onMouseLeave={syncPause}
      onFocus={syncPause}
      onBlur={syncPause}
    >
      {notices.map((item) => (
        <Toast key={item.id} item={item} paused={paused} remove={remove} />
      ))}
    </section>
  );
}

function Toast({
  item,
  paused,
  remove,
}: {
  item: Notice;
  paused: boolean;
  remove: (id: number) => void;
}) {
  const { id, message, action, variant = "default", preserve, blocking } = item;
  const ref = useRef<HTMLDivElement>(null);
  const timeLeft = useRef(item.duration ?? 3500);
  const dismiss = useCallback(async () => {
    const node = ref.current;
    if (!node || node.hasAttribute("data-closing")) return;
    node.setAttribute("data-closing", "");
    await Promise.allSettled(node.getAnimations().map((animation) => animation.finished));
    remove(id);
  }, [id, remove]);

  useEffect(() => {
    if (paused || preserve) return;
    const start = performance.now();
    const timeout = setTimeout(dismiss, timeLeft.current);
    return () => {
      clearTimeout(timeout);
      timeLeft.current -= performance.now() - start;
    };
  }, [paused, preserve, dismiss]);

  return (
    <div className="ui-toast-item z-0 min-h-0" ref={ref}>
      <div
        className={cn(
          "ui-toast flex gap-3 rounded-panel p-4",
          action ? "flex-col items-stretch" : "items-center",
        )}
        data-variant={variant}
      >
        <p
          className="max-h-[20dvh] min-w-0 flex-1 overflow-auto wrap-anywhere transition-fade"
          role={blocking ? "alert" : undefined}
        >
          {message}
        </p>
        {action ? (
          <div className="flex justify-end transition-fade">
            <Button className="text-inherit" size="small" variant="tertiary" onClick={dismiss}>
              Dismiss
            </Button>
            <Button
              size="small"
              variant="primary"
              onClick={() => {
                action.onClick();
                if (!preserve) void dismiss();
              }}
            >
              {action.label}
            </Button>
          </div>
        ) : (
          <IconButton
            className="-mt-px text-inherit"
            label="Dismiss notification"
            onClick={dismiss}
          >
            <Cross />
          </IconButton>
        )}
      </div>
    </div>
  );
}
