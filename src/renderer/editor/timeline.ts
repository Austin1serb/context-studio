import type { Entry } from "../../shared/studio";
import type { Draft } from "../use-studio";
import { currentEntryTokens, matchesEntryFilter } from "./budget.ts";
import { toolPresentation } from "./tool-presentation.ts";

export interface HistoryGroup {
  id: string;
  kind: "compact" | "shared";
  entries: Entry[];
  total: number;
  tokens: number;
  dirty: boolean;
  allShared: boolean;
}

interface TimelineBlock {
  id: string;
  history: HistoryGroup[];
  activity: Entry[];
}

// A lock on deletion alone protects a linked call. A history error can lock the
// whole file. Neither means the entry itself belongs to a shared prefix.
function historyKind(entry: Entry, historyError: boolean) {
  if (entry.contextScope === "compact") return "compact";
  if (entry.sharedLocked && !historyError) return "shared";
  return null;
}

export function buildTimeline(
  entries: Entry[],
  historyError: boolean,
  draft: Draft,
  filter: string,
  query: string,
) {
  const blocks: TimelineBlock[] = [];
  const q = query.toLowerCase();
  let block: TimelineBlock | undefined;
  let previousKind: HistoryGroup["kind"] | null = null;
  for (const entry of entries) {
    if (!entry.inActiveContext) continue;
    const kind = historyKind(entry, historyError);
    // Decide boundaries before filtering. Hidden rows must never merge two
    // different runs or change which disclosure owns an edit.
    if (!block || (kind && !previousKind)) {
      block = { id: entry.id, history: [], activity: [] };
      blocks.push(block);
    }
    previousKind = kind;
    const edit = draft.edits.get(entry.id);
    const matches =
      matchesEntryFilter(entry, filter) &&
      (!q ||
        [entry.role, entry.toolName, toolPresentation(entry)?.label, edit ?? entry.text]
          .join(" ")
          .toLowerCase()
          .includes(q));
    if (!kind) {
      if (matches) block.activity.push(entry);
      continue;
    }

    let group = block.history.at(-1);
    if (group?.kind !== kind) {
      group = {
        id: `${kind}:${entry.id}`,
        kind,
        entries: [],
        total: 0,
        tokens: 0,
        dirty: false,
        allShared: !historyError,
      };
      block.history.push(group);
    }
    const deleted = draft.deletions.has(entry.id);
    group.total++;
    group.allShared &&= Boolean(entry.sharedLocked);
    group.dirty ||= edit !== undefined || deleted;
    if (!deleted) group.tokens += currentEntryTokens(entry, draft.edits);
    if (matches) group.entries.push(entry);
  }
  for (const block of blocks) {
    block.history = block.history.filter((group) => group.entries.length);
  }
  return blocks.filter((block) => block.history.length || block.activity.length);
}
