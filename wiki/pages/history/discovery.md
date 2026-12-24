---
summary: "Debug missing sessions, incorrect sidebar titles, parent grouping, running status and the difference between a subagent and a fork."
paths:
  - src/main/history/discovery.mjs
  - src/main/history/shared-history.mjs
  - src/renderer/sidebar/
---

# Session discovery

[discoverRollouts](../../../src/main/history/discovery.mjs) starts from uncompressed JSONL files. The default view scans the sessions tree with a file cap before sorting by modification time. A database row alone never creates a sidebar item. Archived and compressed files still count for [shared history](shared-history.md).

## Which file appears in Threads

Codex can keep the same conversation ID across several files after a revert. Before sorting and limiting the list, `currentSegments` checks each file’s header ID and resolved path against `threads.id` and `threads.rollout_path` in `state_5.sqlite`. A unique match gets `isCurrentSegment` and represents that conversation in the sidebar. A newer modification time on another file cannot override Codex’s choice.

If the database is unavailable or the scan finds no unique match, keep the discovered files visible. Forks with distinct IDs remain separate even when their titles match. The sidebar filter leaves the full [shared history index](shared-history.md#why-an-action-is-locked) intact. See [editor refresh](../editor.md#state-that-must-survive-a-redraw) for active file changes.

## If a title looks like prompt text

`threadMetadata` opens `state_5.sqlite` for reading. It selects available columns and joins by resolved rollout path first, then header ID. A nonempty `threads.name` wins. Otherwise subagents use their nickname and path. Other threads fall back to cleaned title or opening message. Check SQLite availability, schema and path matching before changing truncation in [the thread row](../../../src/renderer/sidebar/thread-line.tsx). [Sidebar search](../../../src/renderer/sidebar/group-threads.ts) keeps a matching parent’s children and narrows child-only matches to those subagents.

## Three independent relationships

- Spawn edges or source metadata identify the parent for sidebar grouping. Children nest only when their parent is present in the current list. Show the subagent toggle when the parent or a child is selected.
- `forked_from_id` identifies a fork. The sidebar shows the fork icon only when `isSubagent` is false. [Thread groups](../../../src/renderer/sidebar/thread-group.tsx) connect nested subagents with lines that end at the last visible child after filtering. Fork creation belongs to Codex.
- `history_base` identifies a [physical segment](shared-history.md). After a revert its ID can differ from the conversation ID even within one thread. The inherited-history hint compares header IDs and cannot establish that another conversation owns the referenced file.

`scanLifecycle` caches file summaries by size and modification time. It scans backward for the last lifecycle event. The editor reparses the complete file on open. The sidebar shows a rotating ring during active turns. An idle indicator alone cannot authorize a save.

Check [title and dependency fixtures](../../../tests/unit/history-and-titles.test.mjs) and [lifecycle tests](../../../tests/unit/rollout.test.mjs).
