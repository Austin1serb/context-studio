---
summary: "Change editability, tool deletion, compacted messages and Desktop duplicates. Trace which raw records an entry can modify."
paths:
  - src/main/history/rollout.mjs
  - src/main/history/images.mjs
  - src/renderer/editor/entry-images.tsx
  - tests/unit/images.test.mjs
  - src/main/history/tool-activity.mjs
  - tests/unit/tool-activity.test.mjs
  - src/main/history/ui-summary.mjs
  - src/main/history/studio.mjs
---

# Entries and linked records

In [rollout.mjs](../../../src/main/history/rollout.mjs), `parseJsonl` retains original lines alongside parsed records. `buildEntries` projects those records into cards. IDs include physical line indexes, sometimes a replacement history index and call ID. They belong to a particular snapshot. Never replay drafts against a different hash.

## Compaction and mirrors

The latest `compacted` record defines the active base. `buildReplacementHistoryEntries` addresses items inside its `replacement_history` array. [studioSummary](../../../src/main/history/studio.mjs) excludes inactive entries from the editor. Keep their raw records for matching, synchronization and full-history totals. A legacy compaction may supply only a summary.

A compacted edit can also affect the Desktop transcript. The raw counterpart helpers link a unique match before compaction. Ambiguous or missing matches do not justify guessing. For messages, `synchronizeDisplayEvents` also updates matching user or assistant events within three lines. Keep its matching rules aligned with deletion and [shared locks](shared-history.md).

## Tool activity

[Tool classification](../../../src/main/history/tool-activity.mjs) uses explicit tool names and structured Codex data on summary copies. Direct shell tools show **Run command**. A linked `CommandExecution.parsed_cmd` or an unambiguous legacy `exec_command_end` gives a more specific label only when every action agrees on read, list files or search. Direct web requests can identify search, open and find actions through their structured arguments.

Code Mode `exec` keeps its [original name and terminal icon](../editor.md#conversation-timeline). Never parse stored scripts or shell text to infer an action, or match nested tools by position or output similarity.

Native `web_search_call` and `image_generation_call` rows come from active response items, including the compacted base. Their completed events are mirrors. These read-only rows exist only in the summary and cannot be targeted by patches or deletions. Keep original image bytes and encrypted fields out of the renderer. [Activity tests](../../../tests/unit/tool-activity.test.mjs) check ordering, fallback, search, budgets and write protection.

## Image previews

[Image handling](../../../src/main/history/images.mjs) separates structured image attachments from display text in both ordinary and compacted history. Only the image count and accompanying text travel in the initial summary. Expanding a card requests the matching entry and snapshot hash. The worker decodes up to eight local raster images and returns metadata-free WebP thumbnails up to 360 × 240 pixels. [EntryImages](../../../src/renderer/editor/entry-images.tsx) displays them at up to 180 × 120 pixels. External references, oversized inputs, decode failures and extra images get an `[image]` placeholder. Never fetch a remote URL or open a path supplied in a record.

Literal image data URLs inside text have a separate display-only placeholder. Load the original text before editing. Preserve source bytes and [token estimates](budget.md#image-estimates) independently of what the card displays.

## Adding a record type

For paginated sessions, `linkCompletedItems` pairs the raw card with its completed event and any matching final reply in the turn completion. Compacted entries reuse the links on their raw counterpart. Check [transcript sync](../writes/transcript.md) before adding a new display format.

- Define edit and delete permissions independently in both projections. Structured parts can share one line with editable text. Preserve untouched parts. Encrypted reasoning can only be removed as a whole when eligible.
- `applyPatches` redistributes edited text across existing parts. `applyDeletions` collects raw line indexes and nested array indexes before filtering. Removing a tool result also removes its paired call and related events. Renumber paginated ordinals from the declared base.
- Keep validation, serialization and [token accounting](budget.md) consistent. Unmodified records retain their raw JSON. A [shortened UI preview](../../../src/main/history/ui-summary.mjs) must never become replacement content.

Exercise raw and compacted cases in [rollout tests](../../../tests/unit/rollout.test.mjs). Check [large entry loading](../../../tests/unit/ui-summary.test.mjs) separately.
