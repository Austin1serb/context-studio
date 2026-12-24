---
summary: "Explain the After fork divider, invalid starting ordinals, shared prefixes, whole-file locks and output edits that cannot delete their tool call."
paths:
  - src/main/history/shared-history.mjs
  - src/main/history/rollout.mjs
  - src/main/history/discovery.mjs
  - src/renderer/editor/editor.tsx
  - src/renderer/editor/history-group.tsx
  - src/renderer/editor/entry-presentation.ts
  - src/renderer/editor/timeline.ts
  - src/renderer/editor/use-history-notice.ts
---

# Forks and shared history

## Reading a segment

In [rollout.mjs](../../../src/main/history/rollout.mjs), `firstLocalOrdinal` starts paginated validation at `history_base.end_ordinal_exclusive` or zero when no base exists. A missing or malformed boundary cannot be inferred from the first item. Count nonblank records. Physical line indexes still include blank lines.

[The editor](../../../src/renderer/editor/editor.tsx) adds **After fork** above the local entries of an explicit fork. It marks the visible local section. The actual split can precede the first local record. No ancestor transcript is loaded. The [conversation timeline](../editor.md#conversation-timeline) groups consecutive shared entries. When every entry in a compacted group is shared, one lock badge covers the group. Mixed groups show the badge on affected entries. The [history notification hook](../../../src/renderer/editor/use-history-notice.ts) reports inherited segments and read-only errors in toasts.

## Why an action is locked

Resolve dependencies by physical rollout ID. Codex can keep the conversation ID across a revert and switch to a file ending in `-<thread-id>_<rollout-id>.jsonl`. The child header's `history_base.thread_id` names the **rollout**. Matching only the session header ID can silently miss a protected prefix. See [transcript indexing](../writes/transcript.md) for the separate display data.

1. [indexHistory](../../../src/main/history/shared-history.mjs) reads headers under both session roots, including archived and compressed files. Display may reuse cached headers. Save and restore rescan independently.
2. `sharedRange` ignores references ending at or before this segment's start. Across later references it takes the maximum ordinal and byte limits independently. `protectedPrefix` protects complete referenced records and at least the referenced byte count.
3. `markSharedEntries` applies those limits to summary copies. Check the local record, any mirrored Desktop message and all lines affected by [deletion](entries.md). A local output can allow text edits while removal would delete a shared call.
4. `checkSharedHistory` compares original and proposed prefix bytes. If dependency headers cannot be checked or the boundary exceeds available data, affected paginated sessions can become entirely read-only. Investigate the dependency before touching validation.

Reproduce with [history fixtures](../../../tests/unit/history-and-titles.test.mjs). Keep the source unchanged while adding a child to test lock refresh. Include compressed dependents, multibyte text and conflicting [restores](../writes/persistence.md).
