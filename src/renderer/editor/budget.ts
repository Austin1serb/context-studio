import type { Entry, Summary } from "../../shared/studio";

const numbers = new Intl.NumberFormat("en-US");
const encoder = new TextEncoder();

export function fmtNumber(value: number | null | undefined) {
  return numbers.format(value || 0);
}

function estimateTokens(text: string) {
  return Math.ceil(encoder.encode(text).length / 4);
}

export function matchesEntryFilter(entry: Entry, filter: string, deleted = false) {
  if (filter === "all") return true;
  if (filter === "editable") return entry.editable && !deleted;
  if (filter === "tool-output")
    return entry.kind === "tool-output" || entry.kind === "tool-activity";
  if (filter === "message") return ["message", "message-part"].includes(entry.kind);
  return filter === entry.kind;
}

export function currentEntryTokens(entry: Entry, edits: ReadonlyMap<string, string>) {
  const text = edits.get(entry.id);
  return text === undefined || entry.kind === "reasoning" ? entry.tokens : estimateTokens(text);
}

export function calculateBudget(
  current: Summary,
  edits: ReadonlyMap<string, string>,
  deletions: ReadonlySet<string>,
) {
  const history = current.tokenStats.allVisibleTokens;
  const original = current.contextStats.activeVisibleTokens;
  const delta = current.entries.reduce((total, entry) => {
    const tokens = deletions.has(entry.id) ? 0 : currentEntryTokens(entry, edits);
    return total + tokens - entry.tokens;
  }, 0);
  const historyEdited = Math.max(0, history + delta);
  const measured = current.usage?.input ?? 0;
  const projected = Math.max(0, (measured || original) + delta);
  const size = current.usage?.model_context_window || current.meta.contextWindow;
  const percent = size ? Math.min(100, (projected / size) * 100) : null;
  return { historyEdited, delta, size, projected, percent, measured };
}
