import { ChevronRight, GitBranch, Information } from "@nebutra/icons";
import { useState } from "react";
import type { Rollout, Summary } from "../../shared/studio";
import { IconButton, SearchInput, Spinner } from "../ui/controls";
import { ConversationInfo } from "./Details";

interface SidebarProps {
  items: Rollout[] | null;
  unavailable: boolean;
  current: Summary | null;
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
    item.isFork ? "Forked" : item.inheritsHistory ? "Inherited" : "",
    item.sharedRange?.error ? "Read-only" : item.sharedRange ? "Shared" : "",
  ]
    .join(" ")
    .toLowerCase()
    .includes(query);
}

function elapsed(ms: number) {
  const minutes = Math.floor((Date.now() - ms) / 60000);
  if (minutes < 1) return "Now";
  if (minutes < 60) return `${minutes}m`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h`;
  return `${Math.floor(minutes / 1440)}d`;
}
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
  info,
}: Pick<SidebarProps, "open" | "busy"> & {
  item: Rollout;
  child?: boolean;
  active?: string;
  info: (item: Rollout) => void;
}) {
  if (item.error) {
    return (
      <div className="rollout-item">
        <div className="sub">Unable to read thread</div>
      </div>
    );
  }
  const title = item.title || "Untitled thread";
  return (
    <div className="thread-line">
      <button
        type="button"
        className="rollout-item"
        aria-current={item.path === active ? "page" : undefined}
        data-path={item.path}
        disabled={busy}
        onClick={() => open(item)}
        title={title}
      >
        {(child || item.isFork) && <GitBranch size={14} />}
        <span className="title">{title}</span>
        <span className="thread-info text-label-12">
          {item.status.idle ? elapsed(item.mtimeMs) : <Spinner label="Running" />}
        </span>
      </button>
      <IconButton
        label={`Conversation info for ${title}`}
        title="Conversation info"
        className="thread-details"
        onClick={() => info(item)}
      >
        <Information size={14} />
      </IconButton>
    </div>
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

export function Sidebar({ items, unavailable, current, open, busy }: SidebarProps) {
  const [info, setInfo] = useState<Rollout | null>(null);
  const active = current?.path;
  const threadProps = { active, open, busy, info: setInfo };
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState(new Map<string, boolean>());
  const query = search.trim().toLowerCase();
  const groups = groupThreads(items ?? [], query);
  const hint = unavailable
    ? "Threads unavailable"
    : items
      ? "No matching threads"
      : "Loading Codex sessions…";
  return (
    <nav className="sidebar" aria-label="Codex threads">
      <div className="panel-heading">
        <h2 className="text-heading-16" id="thread-heading">
          Threads
        </h2>
        {items && <span className="count">{groups.length}</span>}
      </div>
      <SearchInput
        id="searchInput"
        aria-label="Search threads or paths"
        placeholder="Search threads…"
        shortcut="⌘ K"
        value={search}
        onChange={(value) => {
          setSearch(value);
          setExpanded(new Map());
        }}
      />
      <div id="rolloutList" className="rollout-list">
        {!groups.length ? (
          <div className="empty">{hint}</div>
        ) : (
          groups.map(({ root, subagents }, index) => {
            const id = root.threadId ?? root.path;
            const childActive = subagents.some((item) => item.path === active);
            const showSubagents = subagents.length > 0 && (root.path === active || childActive);
            const visible =
              expanded.get(id) ??
              (childActive || Boolean(query && subagents.some((item) => matches(item, query))));
            const description = `${subagents.length} ${subagents.length === 1 ? "subagent" : "subagents"}`;
            return (
              <div key={root.path} className="thread-group">
                {(!index || day(root.mtimeMs) !== day(groups[index - 1].root.mtimeMs)) && (
                  <h3 className="thread-date text-label-12">{day(root.mtimeMs)}</h3>
                )}
                <div className="thread-row">
                  <Thread item={root} {...threadProps} />
                  {showSubagents && (
                    <button
                      type="button"
                      className="subagent-toggle"
                      data-parent={id}
                      aria-expanded={visible}
                      aria-label={`${visible ? "Collapse" : "Expand"} ${description}`}
                      onClick={() => setExpanded(new Map(expanded).set(id, !visible))}
                    >
                      <ChevronRight size={14} aria-hidden="true" />
                      <span>{description}</span>
                    </button>
                  )}
                </div>
                {showSubagents && (
                  <div className="subagent-fold" inert={!visible} aria-hidden={!visible}>
                    <div className="subagent-list">
                      {subagents
                        .filter((child) => !query || matches(child, query) || matches(root, query))
                        .map((child) => (
                          <div key={child.path} className="subagent-row">
                            <Thread item={child} child {...threadProps} />
                          </div>
                        ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
      {info && <ConversationInfo item={info} current={current} close={() => setInfo(null)} />}
    </nav>
  );
}
