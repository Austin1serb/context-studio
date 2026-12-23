import { ChevronDown, ChevronRight, GitBranch, Message, RefreshClockwise } from "@nebutra/icons";
import { useState } from "react";
import type { Rollout } from "../shared/studio";
import { fmtBytes } from "./budget";
import { IconButton, SearchInput, StatusDot } from "./ui/controls";

function labels(item: Rollout) {
  const result: Array<[string, string]> = [];
  if (item.isFork) result.push(["Forked", "Branched from another conversation."]);
  else if (item.inheritsHistory)
    result.push(["Inherited", "Earlier history comes from another conversation."]);
  if (item.sharedRange?.error) result.push(["Read-only", item.sharedRange.error]);
  else if (item.sharedRange)
    result.push([
      "Shared",
      (item.sharedRange.bytes ?? 0) > item.size
        ? "This session is read-only because the shared history extends beyond this file."
        : "Another session uses part of this history. Shared entries are locked.",
    ]);
  return result;
}

interface SidebarProps {
  items: Rollout[] | null;
  error: string | null;
  active?: string;
  refresh: () => void;
  open: (item: Rollout) => void;
  busy: boolean;
}

function matches(item: Rollout, query: string) {
  return [
    item.title,
    item.path,
    item.cwd,
    item.threadId,
    item.agentNickname,
    item.agentPath,
    ...labels(item).map(([label]) => label),
  ]
    .join(" ")
    .toLowerCase()
    .includes(query);
}

const time = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });
const date = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });
function day(ms: number) {
  const value = new Date(ms);
  const now = new Date();
  if (now.toDateString() === value.toDateString()) return "Today";
  now.setDate(now.getDate() - 1);
  return now.toDateString() === value.toDateString() ? "Yesterday" : date.format(value);
}
function Thread({
  item,
  child,
  active,
  open,
  busy,
}: Pick<SidebarProps, "active" | "open" | "busy"> & { item: Rollout; child?: boolean }) {
  if (item.error) {
    return (
      <div className="rollout-item" title={item.error}>
        <div className="title">{item.name}</div>
        <div className="sub">Unable to read thread</div>
      </div>
    );
  }
  const title = item.title || "Untitled thread";
  return (
    <button
      type="button"
      className="rollout-item"
      aria-current={item.path === active ? "page" : undefined}
      data-path={item.path}
      disabled={busy}
      onClick={() => open(item)}
      title={`${title}\n${item.threadId ?? ""}\n${item.path}`}
    >
      <span className="thread-icon">
        {item.isFork || child ? <GitBranch size={15} /> : <Message size={15} />}
      </span>
      <span className="title">{title}</span>
      <span className="thread-info text-label-12">
        <StatusDot tone={item.status.idle ? "green" : "amber"} />
        {item.status.idle ? "Idle" : "Running"}
        <span>·</span>
        {time.format(item.mtimeMs)}
        <span>·</span>
        {fmtBytes(item.size)}
      </span>
      <span className="thread-meta text-label-12">
        <code>{item.threadId?.slice(-8)}</code>
        {child && <span>Local</span>}
        {labels(item).map(([label, hint]) => (
          <span key={label} title={hint}>
            {label}
          </span>
        ))}
      </span>
    </button>
  );
}

function groupThreads(items: Rollout[], query: string) {
  const byId = new Set(items.map((item) => item.threadId));
  const children = new Map<string, Rollout[]>();
  const roots: Rollout[] = [];
  for (const item of items) {
    const parent = item.parentThreadId;
    if (parent && byId.has(parent)) {
      const group = children.get(parent) ?? [];
      group.push(item);
      children.set(parent, group);
    } else roots.push(item);
  }
  return roots
    .map((root) => ({
      root,
      subagents: (children.get(root.threadId ?? "") ?? []).sort((a, b) => b.mtimeMs - a.mtimeMs),
    }))
    .filter(
      ({ root, subagents }) =>
        !query || matches(root, query) || subagents.some((item) => matches(item, query)),
    );
}

export function Sidebar({ items, error, refresh, ...threadProps }: SidebarProps) {
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState(new Set<string>());
  const query = search.trim().toLowerCase();
  const groups = groupThreads(items ?? [], query);
  const hint = error ?? (items ? "No matching threads" : "Loading Codex sessions…");
  function toggle(id: string) {
    const next = new Set(expanded);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setExpanded(next);
  }
  return (
    <nav className="sidebar" aria-label="Codex threads">
      <div className="panel-heading">
        <h2 className="text-heading-16">Threads</h2>
        {items && <span className="count">{groups.length}</span>}
        <IconButton id="refreshButton" label="Refresh threads" onClick={refresh}>
          <RefreshClockwise size={15} />
        </IconButton>
      </div>
      <SearchInput
        id="searchInput"
        aria-label="Search threads or paths"
        placeholder="Search threads…"
        shortcut="⌘ K"
        value={search}
        onChange={setSearch}
      />
      <div id="rolloutList" className="rollout-list">
        {error || !groups.length ? (
          <div className="empty">{hint}</div>
        ) : (
          groups.map(({ root, subagents }, index) => {
            const id = root.threadId ?? root.path;
            const visible =
              expanded.has(id) || Boolean(query && subagents.some((item) => matches(item, query)));
            const description = `${subagents.length} ${subagents.length === 1 ? "subagent" : "subagents"}`;
            return (
              <div key={root.path} className="thread-group">
                {(!index || day(root.mtimeMs) !== day(groups[index - 1].root.mtimeMs)) && (
                  <h3 className="thread-date text-label-12">{day(root.mtimeMs)}</h3>
                )}
                <div className="thread-row">
                  <Thread item={root} {...threadProps} />
                  {subagents.length > 0 && (
                    <button
                      type="button"
                      className="subagent-toggle"
                      data-parent={id}
                      aria-expanded={visible}
                      aria-label={`${visible ? "Collapse" : "Expand"} ${description}`}
                      onClick={() => toggle(id)}
                    >
                      {visible ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                      {description}
                    </button>
                  )}
                </div>
                {visible && (
                  <div className="subagent-list">
                    {subagents
                      .filter((child) => !query || matches(child, query) || matches(root, query))
                      .map((child) => (
                        <div key={child.path} className="subagent-row">
                          <Thread item={child} child {...threadProps} />
                        </div>
                      ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </nav>
  );
}
