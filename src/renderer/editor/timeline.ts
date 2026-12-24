import type { Entry } from "../../shared/studio";
import type { Draft } from "../use-studio";
import { currentEntryTokens, matchesEntryFilter } from "./budget.ts";
import { toolPresentation } from "./tool-presentation.ts";

export interface EntryGroupData {
  id: string;
  kind: "compact" | "shared" | "tools";
  entries: Entry[];
  total: number;
  tokens: number;
  imageCount: number;
  dirty: boolean;
  allShared: boolean;
}

export type TimelineRow = Entry | EntryGroupData;

interface TimelineBlock {
  id: string;
  history: EntryGroupData[];
  activity: TimelineRow[];
}

const genericTools = new Set(["exec", "js", "wait"]);
const minToolGroup = 3;

// A lock on deletion alone protects a linked call. A history error can lock the
// whole file. Neither means the entry itself belongs to a shared prefix.
function groupKind(entry: Entry, historyError: boolean, filter: string) {
  if (entry.contextScope === "compact") return "compact";
  if (entry.sharedLocked && !historyError) return "shared";
  if (
    filter === "all" &&
    entry.kind === "tool-output" &&
    !entry.toolActivity &&
    genericTools.has(entry.toolName ?? "")
  ) {
    return "tools";
  }
  return null;
}

function visibleActivity(row: TimelineRow): TimelineRow | Entry[] {
  if (!("entries" in row)) return row;
  // Use the unfiltered run length so a single search hit keeps its group.
  if (row.total < minToolGroup || !row.entries.length) return row.entries;
  return row;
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
  let group: EntryGroupData | undefined;
  for (const entry of entries) {
    if (!entry.inActiveContext) continue;
    const kind = groupKind(entry, historyError, filter);
    const history = kind === "compact" || kind === "shared";
    // Decide boundaries before filtering. Hidden rows must never merge two
    // different runs or change which disclosure owns an edit.
    if (!block || (history && (!group || group.kind === "tools"))) {
      block = { id: entry.id, history: [], activity: [] };
      blocks.push(block);
    }
    const edit = draft.edits.get(entry.id);
    const deleted = draft.deletions.has(entry.id);
    const matches =
      matchesEntryFilter(entry, filter, deleted) &&
      (!q ||
        [entry.role, entry.toolName, toolPresentation(entry)?.label, edit ?? entry.text]
          .join(" ")
          .toLowerCase()
          .includes(q));
    if (!kind) {
      group = undefined;
      if (matches) block.activity.push(entry);
      continue;
    }

    if (group?.kind !== kind) {
      group = {
        id: `${kind}:${entry.id}`,
        kind,
        entries: [],
        total: 0,
        tokens: 0,
        imageCount: 0,
        dirty: false,
        allShared: history && !historyError,
      };
      if (history) block.history.push(group);
      else block.activity.push(group);
    }
    group.total++;
    group.imageCount += entry.imageCount ?? 0;
    group.allShared &&= Boolean(entry.sharedLocked);
    group.dirty ||= edit !== undefined || deleted;
    if (!deleted) group.tokens += currentEntryTokens(entry, draft.edits);
    if (matches) group.entries.push(entry);
  }
  for (const block of blocks) {
    block.history = block.history.filter((group) => group.entries.length);
    block.activity = block.activity.flatMap(visibleActivity);
  }
  return blocks.filter((block) => block.history.length || block.activity.length);
}
