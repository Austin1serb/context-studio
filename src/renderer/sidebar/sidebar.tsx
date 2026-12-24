import { useState } from "react";
import type { Rollout, Summary } from "../../shared/studio";
import { Badge, ListMessage, SearchInput } from "../ui/controls";
import { ConversationInfo } from "./conversation-info";
import { groupThreads } from "./group-threads";
import { ThreadGroup } from "./thread-group";

export interface SidebarProps {
  items: Rollout[] | null;
  unavailable: boolean;
  current: Summary | null;
  active: string | undefined;
  open: (item: Rollout) => void;
  busy: boolean;
}

const date = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });
function day(ms: number) {
  const value = new Date(ms);
  const now = new Date();
  if (now.toDateString() === value.toDateString()) return "Today";
  now.setDate(now.getDate() - 1);
  return now.toDateString() === value.toDateString() ? "Yesterday" : date.format(value);
}

export function Sidebar({ items, unavailable, current, active, open, busy }: SidebarProps) {
  const [info, setInfo] = useState<Rollout | null>(null);
  const threadProps = { active, open, busy, info: setInfo };
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState(new Map<string, boolean>());

  const groups = groupThreads(items ?? [], search);
  const hint = unavailable
    ? "Threads unavailable"
    : items
      ? "No matching threads"
      : "Loading Codex sessions…";
  return (
    <nav className="sidebar flex min-h-0 flex-1 flex-col" aria-label="Codex threads">
      <SearchInput
        id="searchInput"
        className="mx-2 mt-3 mb-4 w-auto flex-none in-[.drawer]:mt-2 in-[.drawer]:mr-12"
        aria-label="Search threads or paths"
        placeholder="Search threads"
        shortcut="⌘ K"
        value={search}
        onChange={(value) => {
          setSearch(value);
          setExpanded(new Map());
        }}
      />
      <div className="flex items-center gap-2 px-4.5 py-1">
        <h2 className="text-button-14" id="thread-heading">
          Threads
        </h2>
        {items && <Badge size="small">{groups.length}</Badge>}
      </div>
      <div id="rolloutList" className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-4">
        {!groups.length ? (
          <ListMessage>{hint}</ListMessage>
        ) : (
          groups.map((group, index) => {
            const { root } = group;
            const id = root.threadId ?? root.path;
            const label = day(root.mtimeMs);
            return (
              <ThreadGroup
                key={root.path}
                group={group}
                dateLabel={
                  !index || label !== day(groups[index - 1].root.mtimeMs) ? label : undefined
                }
                listId={`subagents-${index}`}
                expanded={expanded.get(id)}
                setExpanded={(value) => setExpanded((previous) => new Map(previous).set(id, value))}
                actions={threadProps}
              />
            );
          })
        )}
      </div>
      {info && <ConversationInfo item={info} current={current} close={() => setInfo(null)} />}
    </nav>
  );
}
