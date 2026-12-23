---
summary: "Debug Context Studio transcript sync. Check linked display events, physical segment IDs, SQLite checkpoints and turn positions."
paths:
  - lib/rollout.mjs
  - lib/transcript.mjs
  - lib/shared-history.mjs
  - lib/backups.mjs
---

# Paginated transcript indexing

If the model and transcript disagree, first trace [what Codex sends after an edit](../history/model-context.md). For a stale display after Save, check the following links between records.

- Start with the active path in `state_5.sqlite` and walk [physical segment references](../history/shared-history.md). Several files can share the same conversation ID.
- For a final assistant reply, match the response item to the completed `AgentMessage` by item ID and to the completion event by turn ID. A matching `last_agent_message` can hold another copy. The nearby legacy message match in [rollout.mjs](../../../lib/rollout.mjs) misses this format.
- Codex projects `item_completed` into `thread_history_1.sqlite`. A matching `thread_items` row belongs to the physical rollout ID, turn ID and item ID. Inspect `thread_turns` start and end positions plus `thread_history_projection_state` offsets and revision. A terminal ordinal includes that line. Its end byte offset points just past the line.

Avoid deleting index rows to force a rebuild. In the bundled engine, clearing the rows made a turn disappear across restarts.

## Save and restore

[Transcript sync](../../../lib/transcript.mjs) checks the active path when a state database exists. It verifies the original checkpoint, item positions and turn boundaries, then updates changed rows and advances the revision in a SQLite transaction around file replacement. It counts line endings and UTF-8 bytes directly. Shared prefix checks still apply. The file rename and SQLite commit are separate operations. Keep clients closed throughout.

User input IDs can differ from the display IDs. Match unique text within the turn when needed. Command results use the call ID because the model output can include extra execution details. Ambiguous matches, realtime sessions and stale indexes block the write. See [backups](persistence.md) for snapshot requirements.

Run [transcript tests](../../../test/transcript.test.mjs) and exercise Save in an isolated Codex home with a loopback mock model. Compare `thread/items/list` after restart and inspect the next model request after resuming. Verify that editing a fork leaves the parent unchanged.
