---
summary: "Change editability, tool deletion, compacted messages and Desktop duplicates. Trace which raw records an entry can modify."
paths:
  - src/main/history/rollout.mjs
  - src/main/history/ui-summary.mjs
  - src/main/history/studio.mjs
---

# Entries and linked records

In [rollout.mjs](../../../src/main/history/rollout.mjs), `parseJsonl` retains original lines alongside parsed records. `buildEntries` projects those records into cards. IDs include physical line indexes, sometimes a replacement history index and call ID. They belong to a particular snapshot. Never replay drafts against a different hash.

## Compaction and mirrors

The latest `compacted` record defines the active base. `buildReplacementHistoryEntries` addresses items inside its `replacement_history` array. [studioSummary](../../../src/main/history/studio.mjs) excludes inactive entries from the editor. Keep their raw records for matching, synchronization and full-history totals. A legacy compaction may supply only a summary.

A compacted edit can also affect the Desktop transcript. The raw counterpart helpers link a unique match before compaction. Ambiguous or missing matches do not justify guessing. For messages, `synchronizeDisplayEvents` also updates matching user or assistant events within three lines. Keep its matching rules aligned with deletion and [shared locks](shared-history.md).

## Adding a record type

For paginated sessions, `linkCompletedItems` pairs the raw card with its completed event and any matching final reply in the turn completion. Compacted entries reuse the links on their raw counterpart. Check [transcript sync](../writes/transcript.md) before adding a new display format.

- Define edit and delete permissions independently in both projections. Structured parts can share one line with editable text. Preserve untouched parts. Encrypted reasoning can only be removed as a whole when eligible.
- `applyPatches` redistributes edited text across existing parts. `applyDeletions` collects raw line indexes and nested array indexes before filtering. Removing a tool result also removes its paired call and related events. Renumber paginated ordinals from the declared base.
- Keep validation, serialization and [token accounting](budget.md) consistent. Unmodified records retain their raw JSON. A [shortened UI preview](../../../src/main/history/ui-summary.mjs) must never become replacement content.

Exercise raw and compacted cases in [rollout tests](../../../tests/unit/rollout.test.mjs). Check [large entry loading](../../../tests/unit/ui-summary.test.mjs) separately.
