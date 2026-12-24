import { Layers, LockClosed } from "@nebutra/icons";
import type { ReactNode } from "react";
import type { Entry } from "../../shared/studio";
import { Badge, Disclosure } from "../ui/controls";
import { fmtNumber } from "./budget";
import { EntryList } from "./entry-list";
import { EntryStats } from "./entry-stats";
import { SummaryLabel } from "./entry-summary";
import type { HistoryGroup as Group } from "./timeline";

function HistorySummary({ group }: { group: Group }) {
  const compact = group.kind === "compact";
  const Icon = compact ? Layers : LockClosed;
  return (
    <>
      <Icon size={16} aria-hidden="true" />
      <SummaryLabel>
        <span className="history-label text-button-14 text-fg">
          {compact ? "Compacted context" : "Shared history"}
        </span>
        <span className="text-label-13">
          {group.entries.length < group.total && `${fmtNumber(group.entries.length)} of `}
          {fmtNumber(group.total)} {group.total === 1 ? "entry" : "entries"}
        </span>
        {compact && group.allShared && (
          <Badge size="small" tone="amber">
            <LockClosed /> Shared · Locked
          </Badge>
        )}
        {group.dirty && (
          <Badge size="small" tone="blue">
            Edited
          </Badge>
        )}
      </SummaryLabel>
      <EntryStats tokens={group.tokens} title="Estimated tokens in the entire group" />
    </>
  );
}

export function HistoryGroup({
  group,
  open,
  toggle,
  renderEntry,
}: {
  group: Group;
  open: boolean;
  toggle: () => void;
  renderEntry: (entry: Entry, shared: boolean) => ReactNode;
}) {
  return (
    <div className="history-group">
      <Disclosure open={open} toggle={toggle} summary={<HistorySummary group={group} />}>
        <EntryList
          entries={group.entries}
          active={open}
          render={(entry) => renderEntry(entry, group.allShared)}
        />
      </Disclosure>
    </div>
  );
}
