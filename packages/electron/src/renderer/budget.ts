import type { Entry, Summary } from "../shared/studio";

const numbers = new Intl.NumberFormat("en-US");
const times = new Intl.DateTimeFormat("en-US", {
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});
const encoder = new TextEncoder();

export function fmtNumber(value: number | null | undefined) {
  return numbers.format(value || 0);
}

export function fmtBytes(value: number) {
  if (value < 1024) return `${value} B`;
  if (value < 1024 ** 2) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / 1024 ** 2).toFixed(1)} MB`;
}

export function fmtTime(ms: number) {
  return times.format(ms);
}

function estimateTokens(text: string) {
  return Math.ceil(encoder.encode(text).length / 4);
}

function longestCommonPrefix(left: string, right: string | undefined) {
  const a = String(left ?? "");
  const b = String(right ?? "");
  let index = 0;
  const limit = Math.min(a.length, b.length);
  while (index < limit && a[index] === b[index]) index += 1;
  return a.slice(0, index);
}

export function analyzePrefixReuse(
  current: Summary,
  edits: ReadonlyMap<string, string>,
  deletions: ReadonlySet<string>,
) {
  const {
    entries,
    contextStats: { prefixSegments: segments, activeVisibleTokens: activeTokens },
  } = current;
  const totalTokens = activeTokens || segments.reduce((sum, segment) => sum + segment.tokens, 0);
  const changed = (segment: (typeof segments)[number]) =>
    (segment.deleteId != null && deletions.has(segment.deleteId)) ||
    (segment.editId != null && edits.has(segment.editId));
  const firstIndex = segments.findIndex(changed);
  const first = segments[firstIndex];
  const dirty = edits.size > 0 || deletions.size > 0;

  if (!first) {
    return {
      kind: dirty ? "inactive" : "unchanged",
      badge: dirty ? "Prefix intact" : "Unchanged",
      preservedTokens: totalTokens,
      ratio: totalTokens ? 100 : 0,
      detail: dirty
        ? "Only archived entries changed. The current model input is unchanged."
        : "Active history is unchanged.",
    };
  }

  let preservedTokens = segments
    .slice(0, firstIndex)
    .reduce((sum, segment) => sum + segment.tokens, 0);
  if (
    first.editId &&
    edits.has(first.editId) &&
    !(first.deleteId && deletions.has(first.deleteId))
  ) {
    const entry = entries.find((item) => item.id === first.editId);
    if (entry)
      preservedTokens += Math.min(
        first.tokens,
        estimateTokens(longestCommonPrefix(entry.text, edits.get(first.editId))),
      );
  }
  preservedTokens = Math.min(totalTokens, Math.max(0, preservedTokens));
  const suffixOnly = segments.slice(firstIndex + 1).every(changed);
  const ratio = totalTokens ? (preservedTokens / totalTokens) * 100 : 0;
  return {
    kind: suffixOnly ? "suffix" : "broken",
    badge: suffixOnly ? "Tail only" : "Prefix changed",
    preservedTokens,
    ratio,
    detail: suffixOnly
      ? `Everything from “${first.label}” onward changed. Earlier input may still be cached.`
      : `The first change is at “${first.label}”. Later entries may need to be processed again.`,
  };
}

export function matchesEntryScope(entry: Entry, scope: string) {
  if (scope === "compact")
    return entry.contextScope === "compact" || entry.container === "replacement_history";
  if (scope === "pre-compact")
    return entry.contextScope === "pre-compact" || Boolean(entry.archived);
  return (
    entry.contextScope === "post-compact" ||
    (entry.inActiveContext && entry.container !== "replacement_history")
  );
}

export function matchesEntryFilter(entry: Entry, filter: string) {
  if (["active", "all"].includes(filter)) return true;
  if (filter === "editable") return Boolean(entry.editable);
  if (filter === "tool-output") return entry.kind === "tool-output";
  if (filter === "message") return ["message", "message-part"].includes(entry.kind);
  if (filter === "deletable") return Boolean(entry.deletable);
  if (filter === "locked") return !entry.editable && !entry.deletable;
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
  let historyEdited = 0;
  let activeEdited = 0;
  let originalCards = 0;
  let inactiveChanges = 0;
  for (const entry of current.entries) {
    const tokens = deletions.has(entry.id) ? 0 : currentEntryTokens(entry, edits);
    historyEdited += tokens;
    if (entry.inActiveContext) {
      originalCards += entry.tokens;
      activeEdited += tokens;
    } else if (edits.has(entry.id) || deletions.has(entry.id)) {
      inactiveChanges++;
    }
  }
  // Some active records, including tool calls, have no separate editor card.
  activeEdited += Math.max(0, original - originalCards);
  const saved = Math.max(0, original - activeEdited);
  const reference = current.usage?.reference_input_usage ?? current.usage?.last_token_usage;
  const measured = Number(reference?.input_tokens) || 0;
  const external = measured ? Math.max(0, measured - original) : null;
  const projected = measured ? Math.max(0, measured + activeEdited - original) : activeEdited;
  const size = current.usage?.model_context_window || current.meta.contextWindow;
  const percent = size ? Math.min(100, (projected / size) * 100) : null;
  return {
    history,
    historyEdited,
    original,
    activeEdited,
    saved,
    external,
    projected,
    percent,
    measured,
    inactiveChanges,
  };
}
