import { useMemo, useState } from "react";
import type { Summary } from "../../shared/studio";

function toggled(previous: Set<string>, id: string) {
  const next = new Set(previous);
  if (!next.delete(id)) next.add(id);
  return next;
}

type Expansion = Map<string, string | undefined>;
const emptyExpansion: Expansion = new Map();

export interface EntryExpansion {
  open: boolean;
  toggle: () => void;
  expanded: boolean;
  expand: (text?: string) => void;
}

export function useEntryExpansion(doc: Summary, filtering: boolean) {
  const [opened, setOpened] = useState(new Set<string>());
  const [closedMatches, setClosedMatches] = useState(new Set<string>());
  // Entry IDs can be reused after deleting records or restoring a backup.
  const [loaded, setLoaded] = useState({ hash: doc.hash, entries: emptyExpansion });
  const expanded = loaded.hash === doc.hash ? loaded.entries : emptyExpansion;
  const entries = useMemo(
    () =>
      doc.entries.map((entry) => {
        const full = expanded.get(entry.id);
        return full === undefined ? entry : { ...entry, text: full, textOmitted: false };
      }),
    [expanded, doc.entries],
  );

  function forEntry(id: string): EntryExpansion {
    return {
      open: opened.has(id),
      toggle: () => setOpened((previous) => toggled(previous, id)),
      expanded: expanded.has(id),
      expand: (text) => {
        setLoaded((previous) => {
          const next = new Map(previous.hash === doc.hash ? previous.entries : emptyExpansion);
          if (next.has(id)) next.delete(id);
          else next.set(id, text);
          return { hash: doc.hash, entries: next };
        });
      },
    };
  }

  // A search opens matching groups by default without changing the user's normal view.
  function forHistory(id: string) {
    const update = filtering ? setClosedMatches : setOpened;
    return {
      open: filtering ? !closedMatches.has(id) : opened.has(id),
      toggle: () => update((previous) => toggled(previous, id)),
    };
  }

  return { entries, forEntry, forHistory, resetMatches: () => setClosedMatches(new Set()) };
}
