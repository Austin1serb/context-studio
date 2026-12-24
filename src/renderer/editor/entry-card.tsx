import { ClockRewind, LockClosed, RefreshCounterClockwise, Trash } from "@nebutra/icons";
import { useRef } from "react";
import type { Entry, EntryDetail } from "../../shared/studio";
import { Disclosure, IconButton } from "../ui/controls";
import type { Draft } from "../use-studio";
import { currentEntryTokens } from "./budget";
import { EntryBody } from "./entry-body";
import { EntrySummary } from "./entry-summary";
import type { EntryExpansion } from "./use-entry-expansion";

export interface EntryActions {
  busy: boolean;
  edit: (entry: Entry, text: string) => void;
  toggleDeletion: (entry: Entry) => void;
  loadEntry: (id: string) => Promise<EntryDetail>;
  fail: (error: unknown) => void;
}

export function ReadOnlyLock() {
  return (
    <IconButton label="Read-only" disabled>
      <LockClosed className="text-warning" />
    </IconButton>
  );
}

export function EntryCard({
  entry,
  lock,
  draft,
  actions,
  expansion,
}: {
  entry: Entry;
  lock: string;
  draft: Draft;
  actions: EntryActions;
  expansion: EntryExpansion;
}) {
  const ref = useRef<HTMLElement>(null);
  const { busy, edit, toggleDeletion } = actions;
  const edited = draft.edits.get(entry.id);
  const changed = edited !== undefined;
  const deleted = draft.deletions.has(entry.id);
  const readOnly = !entry.editable && !entry.deletable;
  const classes = ["entry-card", deleted && "deleted", readOnly && "locked"];
  function show(fullText?: string) {
    expansion.expand(fullText);
    requestAnimationFrame(() => ref.current?.scrollIntoView({ block: "center" }));
  }
  return (
    <article
      data-kind={entry.kind}
      className={classes.filter(Boolean).join(" ")}
      data-id={entry.id}
      ref={ref}
    >
      <Disclosure
        chevron={false}
        open={expansion.open}
        toggle={expansion.toggle}
        summary={
          <EntrySummary
            entry={entry}
            tokens={currentEntryTokens(entry, draft.edits)}
            lock={lock}
            changed={changed}
            deleted={deleted}
          />
        }
        actions={
          <div className="mr-2 flex min-w-(--actions-width) flex-none items-center justify-end gap-1 text-muted">
            {readOnly && !lock && <ReadOnlyLock />}
            {changed && (
              <IconButton
                label="Reset text"
                className="restore"
                disabled={busy}
                onClick={() => edit(entry, entry.text)}
              >
                <RefreshCounterClockwise />
              </IconButton>
            )}
            {entry.deletable && (
              <IconButton
                label={deleted ? "Undo deletion" : "Delete entry"}
                className={deleted ? "undo" : "delete"}
                disabled={busy}
                onClick={() => toggleDeletion(entry)}
              >
                {deleted ? <ClockRewind /> : <Trash />}
              </IconButton>
            )}
          </div>
        }
      >
        <EntryBody
          entry={entry}
          edited={edited}
          deleted={deleted}
          actions={actions}
          expanded={expansion.expanded}
          expand={show}
        />
      </Disclosure>
    </article>
  );
}
