---
summary: "Debug missing sessions, incorrect sidebar titles, parent grouping, running status and the difference between a subagent and a fork."
paths:
  - lib/discovery.mjs
  - lib/shared-history.mjs
  - public/app.js
---

# Session discovery

[discoverRollouts](../../../lib/discovery.mjs) starts from uncompressed JSONL files. The default view scans the sessions tree with a file cap before sorting by modification time. A database row alone never creates a sidebar item. Archived and compressed files still count for [shared history](shared-history.md).

## If a title looks like prompt text

`threadMetadata` opens `state_5.sqlite` for reading. It selects available columns and joins by resolved rollout path first, then header ID. A nonempty `threads.name` wins. Otherwise subagents use their nickname and path. Other threads fall back to cleaned title or opening message. Check SQLite availability, schema and path matching before changing truncation in [renderRollouts](../../../public/app.js).

## Three independent relationships

- Spawn edges or source metadata identify the parent for sidebar grouping. Children nest only when their parent is present in the current list.
- `forked_from_id` drives the Forked pill. The editor can open existing forks. Fork creation belongs to Codex.
- `history_base` identifies a [physical segment](shared-history.md). After a revert its ID can differ from the conversation ID even within one thread. The Inherited label compares header IDs and cannot establish that another conversation owns the referenced file.

`scanLifecycle` caches file summaries by size and modification time. It scans backward for the last lifecycle event. The editor reparses the complete file on open. A sidebar idle indicator alone cannot authorize a save.

Check [title and dependency fixtures](../../../test/history-and-titles.test.mjs) and [lifecycle tests](../../../test/rollout.test.mjs).
