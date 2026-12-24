import { GitBranch, Information } from "@nebutra/icons";
import type { ComponentProps, ReactNode } from "react";
import type { Rollout } from "../../shared/studio";
import { IconButton, Spinner } from "../ui/controls";

export interface ThreadActions {
  active?: string;
  busy: boolean;
  open: (item: Rollout) => void;
  info: (item: Rollout) => void;
}

function elapsed(ms: number) {
  const minutes = Math.floor((Date.now() - ms) / 60000);
  if (minutes < 1) return "Now";
  if (minutes < 60) return `${minutes}m`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h`;
  return `${Math.floor(minutes / 1440)}d`;
}

export function Thread({
  item,
  child,
  active,
  open,
  busy,
  info,
}: ThreadActions & { item: Rollout; child?: boolean }) {
  if (item.error) {
    return <div className="text-button-14 px-2.5 py-2 text-muted">Unable to read thread</div>;
  }
  return (
    <ThreadLine
      title={item.title || "Untitled thread"}
      aria-current={item.path === active ? "page" : undefined}
      data-path={item.path}
      disabled={busy}
      onClick={() => open(item)}
      info={() => info(item)}
      branch={child || item.isFork}
      status={item.status.idle ? elapsed(item.mtimeMs) : <Spinner label="Running" />}
    />
  );
}

export function ThreadLine({
  title,
  branch,
  status,
  info,
  ...props
}: ComponentProps<"button"> & {
  title: string;
  branch?: boolean;
  status: ReactNode;
  info: () => void;
}) {
  return (
    <div className="thread-line ui-swap relative">
      <button
        type="button"
        className="rollout-item text-button-14 flex w-full items-center gap-2 rounded-control px-2.5 py-2 text-left focus-visible:-outline-offset-2"
        title={title}
        {...props}
      >
        {branch && <GitBranch size={14} />}
        <span className="min-w-0 truncate tracking-[-0.02em]">{title}</span>
        <span className="thread-info text-label-12 ui-swap-rest ml-auto flex min-w-4.5 flex-none items-center justify-end text-muted tabular-nums transition-fade">
          {status}
        </span>
      </button>
      <IconButton
        label={`Conversation info for ${title}`}
        title="Conversation info"
        className="thread-details ui-swap-action absolute top-1/2 right-1.5 -translate-y-1/2"
        onClick={info}
      >
        <Information />
      </IconButton>
    </div>
  );
}
