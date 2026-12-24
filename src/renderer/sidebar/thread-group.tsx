import { ChevronRight } from "@nebutra/icons";
import { Collapse } from "../ui/controls";
import type { ThreadGroupData } from "./group-threads";
import { Thread, type ThreadActions } from "./thread-line";

interface ThreadGroupProps {
  group: ThreadGroupData;
  actions: ThreadActions;
  expanded?: boolean;
  setExpanded: (value: boolean) => void;
  listId: string;
  dateLabel?: string;
}

export function ThreadGroup({
  group,
  actions,
  expanded,
  setExpanded,
  listId,
  dateLabel,
}: ThreadGroupProps) {
  const { root, subagents, visibleSubagents, hasMatchingChild } = group;
  const childActive = subagents.some((item) => item.path === actions.active);
  const showSubagents = root.path === actions.active || childActive;
  const visible = expanded ?? (childActive || hasMatchingChild);
  const description = `${subagents.length} ${subagents.length === 1 ? "subagent" : "subagents"}`;
  return (
    <div className="thread-group">
      {dateLabel && (
        <h3 className="thread-date text-label-12 px-2.5 pb-1 text-muted">{dateLabel}</h3>
      )}
      <div className="thread-row">
        <Thread item={root} {...actions} />
        {subagents.length > 0 && (
          <Collapse open={showSubagents}>
            <button
              type="button"
              className="subagent-toggle text-label-12 mb-1 ml-0.5 flex items-center gap-1 rounded-control px-2 py-1 text-muted hover:bg-hover hover:text-fg focus-visible:-outline-offset-2"
              data-parent={root.threadId ?? root.path}
              aria-controls={listId}
              aria-expanded={visible}
              aria-label={`${visible ? "Collapse" : "Expand"} ${description}`}
              onClick={() => setExpanded(!visible)}
            >
              <ChevronRight className="ui-chevron block flex-none" size={14} aria-hidden="true" />
              <span>{description}</span>
            </button>
          </Collapse>
        )}
      </div>
      {subagents.length > 0 && (
        <Collapse id={listId} open={showSubagents && visible}>
          <div className="ml-3.5 border-l border-line pl-1.25">
            {visibleSubagents.map((child) => (
              <div key={child.path} className="subagent-row">
                <Thread item={child} child {...actions} />
              </div>
            ))}
          </div>
        </Collapse>
      )}
    </div>
  );
}
