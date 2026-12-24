import { Layers, LockClosed } from "@nebutra/icons";
import type { ReactNode } from "react";
import type { Entry } from "../../shared/studio";
import { Badge, Disclosure } from "../ui/controls";
import { Plug } from "../ui/custom-icons";
import { fmtNumber } from "./budget";
import { EntryList } from "./entry-list";
import { EntryStats } from "./entry-stats";
import { SummaryLabel } from "./entry-summary";
import type { EntryGroupData } from "./timeline";

const groups = {
  compact: { Icon: Layers, label: "Compacted context" },
  shared: { Icon: LockClosed, label: "Shared history" },
  tools: { Icon: Plug, label: "Tool outputs" },
};

function GroupSummary({ group }: { group: EntryGroupData }) {
  const { Icon, label } = groups[group.kind];
  return (
    <>
      <span className="grid size-5 flex-none place-items-center">
        <Icon size={16} aria-hidden="true" data-count={Icon === Plug ? group.total : undefined} />
      </span>
      <SummaryLabel>
        <span className="entry-group-label text-button-14 text-fg">{label}</span>
        <span className="text-label-13">
          {group.entries.length < group.total && `${fmtNumber(group.entries.length)} of `}
          {fmtNumber(group.total)} {group.total === 1 ? "entry" : "entries"}
        </span>
        {group.kind === "compact" && group.allShared && (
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
      <EntryStats
        imageCount={group.imageCount}
        tokens={group.tokens}
        title="Estimated tokens in the entire group"
      />
    </>
  );
}

export function EntryGroup({
  group,
  open,
  toggle,
  renderEntry,
}: {
  group: EntryGroupData;
  open: boolean;
  toggle: () => void;
  renderEntry: (entry: Entry, shared: boolean) => ReactNode;
}) {
  return (
    <div className="entry-group">
      <Disclosure open={open} toggle={toggle} summary={<GroupSummary group={group} />}>
        <EntryList
          entries={group.entries}
          active={open}
          render={(entry) => renderEntry(entry, group.allShared)}
        />
      </Disclosure>
    </div>
  );
}
