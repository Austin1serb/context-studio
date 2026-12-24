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
import { Button, IconButton, ModalHost } from "./controls";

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
      setNotices((list) => {
        const remaining = list.filter((item) => item.message !== message);
        // Keep a recovery action available when newer confirmations arrive.
        if (remaining.length >= 3) {
          const index = remaining.findIndex((item) => !item.preserve);
          remaining.splice(Math.max(0, index), 1);
        }
        return [...remaining, { id, message, ...options }];
      });
      return () => remove(id);
    },
    [remove],
  );
  const dialog = dialogs.at(-1);
  return (
    <ToastContext.Provider value={notify}>
      <ModalHost.Provider value={register}>{children}</ModalHost.Provider>
      {createPortal(
        <ToastRegion
          notices={dialog ? notices.filter((item) => !item.workspaceOnly) : notices}
          remove={remove}
        />,
        dialog ?? document.body,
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
      className="ui-toasts"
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
    <div className="ui-toast-item" ref={ref}>
      <div className="ui-toast material-menu" data-variant={variant}>
        <p role={blocking ? "alert" : undefined}>{message}</p>
        {action ? (
          <div className="ui-toast-actions">
            <Button size="small" variant="tertiary" onClick={dismiss}>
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
          <IconButton label="Dismiss notification" onClick={dismiss}>
            <Cross size={16} />
          </IconButton>
        )}
      </div>
    </div>
  );
}
