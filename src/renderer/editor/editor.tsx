import { Fragment, useCallback, useMemo, useRef, useState } from "react";
import type { Entry, Summary } from "../../shared/studio";
import { ListMessage } from "../ui/controls";
import type { Draft } from "../use-studio";
import { EditorToolbar, type EntryFilter } from "./editor-toolbar";
import { type EntryActions, EntryCard } from "./entry-card";
import { EntryList } from "./entry-list";
import { entryLock } from "./entry-presentation";
import { HistoryGroup } from "./history-group";
import { buildTimeline } from "./timeline";
import { useEntryExpansion } from "./use-entry-expansion";

interface EditorProps extends Omit<EntryActions, "loadEntry"> {
  doc: Summary;
  draft: Draft;
}

export function Editor({ doc, draft, ...actions }: EditorProps) {
  const list = useRef<HTMLDivElement>(null);
  const [search, setSearch] = useState<EntryFilter>({ filter: "all", query: "" });
  const { filter, query } = search;
  const { entries, forEntry, forHistory, resetMatches } = useEntryExpansion(
    doc,
    filter !== "all" || query !== "",
  );
  const historyError = Boolean(doc.historyError);
  const timeline = useMemo(
    () => buildTimeline(entries, historyError, draft, filter, query),
    [entries, historyError, draft, filter, query],
  );

  function updateSearch(next: EntryFilter) {
    setSearch(next);
    resetMatches();
    if (list.current) list.current.scrollTop = 0;
  }

  const loadEntry = useCallback(
    (entryId: string) => window.studio.entry({ path: doc.path, entryId, expectedHash: doc.hash }),
    [doc.path, doc.hash],
  );

  const entryActions = { ...actions, loadEntry };
  function renderEntry(entry: Entry, inSharedGroup = false) {
    return (
      <EntryCard
        key={entry.imageCount ? `${entry.id}-${doc.hash}` : entry.id}
        entry={entry}
        draft={draft}
        lock={entryLock(entry, inSharedGroup, historyError)}
        actions={entryActions}
        expansion={forEntry(entry.id)}
      />
    );
  }

  return (
    <div id="editorContent" className="flex min-h-0 flex-1 flex-col overflow-auto">
      <EditorToolbar value={search} onChange={updateSearch} />
      <div
        id="entryList"
        className="entry-list min-h-31 flex-1 overflow-auto overscroll-contain"
        ref={list}
      >
        {!timeline.length ? (
          <ListMessage>No matching entries</ListMessage>
        ) : (
          <>
            {doc.meta.isFork && <div className="timeline-divider">After fork</div>}
            {timeline.map(({ id, history, activity }) => (
              <Fragment key={id}>
                {history.length > 0 && (
                  <div className="material-small ui-list history-list">
                    {history.map((group) => (
                      <HistoryGroup
                        key={group.id}
                        group={group}
                        {...forHistory(group.id)}
                        renderEntry={renderEntry}
                      />
                    ))}
                  </div>
                )}
                {activity.length > 0 && (
                  <>
                    {history.length > 0 && <h2 className="timeline-divider">Current activity</h2>}
                    <div className="material-small">
                      <EntryList entries={activity} render={renderEntry} />
                    </div>
                  </>
                )}
              </Fragment>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
