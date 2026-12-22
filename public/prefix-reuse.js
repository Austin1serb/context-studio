function estimatePrefixTokens(text) {
  return Math.ceil(new TextEncoder().encode(String(text ?? "")).length / 4);
}

function longestCommonPrefix(left, right) {
  const a = String(left ?? "");
  const b = String(right ?? "");
  let index = 0;
  const limit = Math.min(a.length, b.length);
  while (index < limit && a[index] === b[index]) index += 1;
  return a.slice(0, index);
}

export function analyzePrefixReuseState({ segments = [], entries = [], edits = new Map(), deletions = new Set(), activeTokens = 0 }) {
  const totalTokens = activeTokens || segments.reduce((sum, segment) => sum + segment.tokens, 0);
  const changed = (segment) => (segment.deleteId && deletions.has(segment.deleteId))
    || (segment.editId && edits.has(segment.editId));
  const firstIndex = segments.findIndex(changed);
  const dirty = edits.size > 0 || deletions.size > 0;

  if (firstIndex < 0) {
    return {
      kind: dirty ? "inactive" : "unchanged",
      badge: dirty ? "Prefix intact" : "Unchanged",
      preservedTokens: totalTokens,
      ratio: totalTokens ? 100 : 0,
      detail: dirty ? "Only archived entries changed. The current model input is unchanged." : "Active history is unchanged.",
    };
  }

  const first = segments[firstIndex];
  let preservedTokens = segments.slice(0, firstIndex).reduce((sum, segment) => sum + segment.tokens, 0);
  if (first.editId && edits.has(first.editId) && !deletions.has(first.deleteId)) {
    const entry = entries.find((item) => item.id === first.editId);
    if (entry) preservedTokens += Math.min(first.tokens, estimatePrefixTokens(longestCommonPrefix(entry.text, edits.get(first.editId))));
  }
  preservedTokens = Math.min(totalTokens, Math.max(0, preservedTokens));
  const suffixOnly = !segments.slice(firstIndex + 1).some((segment) => !changed(segment));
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

export function matchesEntryScope(entry, scope) {
  if (scope === "compact") return entry.contextScope === "compact" || entry.container === "replacement_history";
  if (scope === "pre-compact") return entry.contextScope === "pre-compact" || Boolean(entry.archived);
  return entry.contextScope === "post-compact" || (entry.inActiveContext && entry.container !== "replacement_history");
}

export function matchesEntryFilter(entry, filter) {
  if (["active", "all"].includes(filter)) return true;
  if (filter === "editable") return Boolean(entry.editable);
  if (filter === "tool-output") return ["tool-output", "mcp-call"].includes(entry.kind);
  if (filter === "message") return ["message", "message-part"].includes(entry.kind);
  if (filter === "deletable") return Boolean(entry.deletable);
  if (filter === "locked") return !entry.editable && !entry.deletable;
  return filter === entry.kind;
}
