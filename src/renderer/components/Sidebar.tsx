import { ChevronRight, GitBranch, Information } from "@nebutra/icons";
import { type ComponentProps, type ReactNode, useState } from "react";
import type { Rollout, Summary } from "../../shared/studio";
import { Badge, Collapse, IconButton, SearchInput, Spinner } from "../ui/controls";
import { ConversationInfo } from "./Details";

interface SidebarProps {
  items: Rollout[] | null;
  unavailable: boolean;
  current: Summary | null;
  active: string | undefined;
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
    <div className="thread-line ui-swap">
      <button type="button" className="rollout-item" title={title} {...props}>
        {branch && <GitBranch size={14} />}
        <span className="title">{title}</span>
        <span className="thread-info text-label-12 ui-swap-rest">{status}</span>
      </button>
      <IconButton
        label={`Conversation info for ${title}`}
        title="Conversation info"
        className="thread-details ui-swap-action"
        onClick={info}
      >
        <Information />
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

export function Sidebar({ items, unavailable, current, active, open, busy }: SidebarProps) {
  const [info, setInfo] = useState<Rollout | null>(null);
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
      <SearchInput
        id="searchInput"
        aria-label="Search threads or paths"
        placeholder="Search threads"
        shortcut="⌘ K"
        value={search}
        onChange={(value) => {
          setSearch(value);
          setExpanded(new Map());
        }}
      />
      <div className="panel-heading">
        <h2 className="text-button-14" id="thread-heading">
          Threads
        </h2>
        {items && <Badge size="small">{groups.length}</Badge>}
      </div>
      <div id="rolloutList" className="rollout-list">
        {!groups.length ? (
          <div className="empty">{hint}</div>
        ) : (
          groups.map(({ root, subagents }, index) => {
            const id = root.threadId ?? root.path;
            const childActive = subagents.some((item) => item.path === active);
            const showSubagents = root.path === active || childActive;
            const listId = `subagents-${index}`;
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
                  {subagents.length > 0 && (
                    <Collapse open={showSubagents}>
                      <button
                        type="button"
                        className="subagent-toggle"
                        data-parent={id}
                        aria-controls={listId}
                        aria-expanded={visible}
                        aria-label={`${visible ? "Collapse" : "Expand"} ${description}`}
                        onClick={() => setExpanded(new Map(expanded).set(id, !visible))}
                      >
                        <ChevronRight size={14} aria-hidden="true" />
                        <span>{description}</span>
                      </button>
                    </Collapse>
                  )}
                </div>
                {subagents.length > 0 && (
                  <Collapse id={listId} open={showSubagents && visible}>
                    <div className="subagent-list">
                      {subagents
                        .filter((child) => !query || matches(child, query) || matches(root, query))
                        .map((child) => (
                          <div key={child.path} className="subagent-row">
                            <Thread item={child} child {...threadProps} />
                          </div>
                        ))}
                    </div>
                  </Collapse>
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
