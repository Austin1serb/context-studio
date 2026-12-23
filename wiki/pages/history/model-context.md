---
summary: "Trace what Codex sends on resume, why JSONL edits can reach the model while the transcript stays stale, and when SQLite positions affect forks and reverts."
---

# What Codex sends after an edit

**For a normal offline resume, changing the active JSONL history alone can change the next model request.** A stale transcript can still show the old reply. Check the outgoing request to verify what the model received. Check `thread/items/list` separately to verify what the client can display.

## Which copy matters?

| Stored data | What Codex uses it for |
| --- | --- |
| Rollout JSONL `response_item` | Replays messages, reasoning, calls and outputs into model history. |
| JSONL `compacted.replacement_history` | Supplies the history at a compaction checkpoint. Editing an earlier raw message can leave its active replacement unchanged. |
| JSONL `event_msg` | Records turn lifecycle and completed items. A final reply can appear again in `item_completed` and `task_complete.last_agent_message`. |
| `thread_history_1.sqlite` | Serves the visible transcript, search and paging. Also tracks indexing progress and turn boundaries. |
| `state_5.sqlite` | Maps a thread to its current rollout path and supplies [sidebar metadata](discovery.md). |

## Trace the next request

Source links pin the inspected OpenAI Codex checkout at `254fb6369c`. The bundled binary was tested separately.

1. [Resume](https://github.com/openai/codex/blob/254fb6369c0ee81c68cdcf0c996116e7156410a4/codex-rs/thread-store/src/local/live_writer.rs#L93-L148) can reuse valid in-memory history. Quit clients before testing disk edits.
2. [Model context loading](https://github.com/openai/codex/blob/254fb6369c0ee81c68cdcf0c996116e7156410a4/codex-rs/thread-store/src/local/model_context.rs#L31-L96) scans paginated JSONL backwards across the thread’s segments. A usable compaction lets the scan stop early.
3. [History reconstruction](https://github.com/openai/codex/blob/254fb6369c0ee81c68cdcf0c996116e7156410a4/codex-rs/core/src/session/rollout_reconstruction.rs#L563-L625) starts with the selected replacement history and replays later items. When investigating a missed edit, check the active replacement and later records first. Runtime instructions, tool definitions and truncation also affect the request.

## Why keep SQLite synchronized?

Codex [projects completed events](https://github.com/openai/codex/blob/254fb6369c0ee81c68cdcf0c996116e7156410a4/codex-rs/app-server-protocol/src/protocol/thread_history_projection.rs#L21-L96) into transcript rows. Its [indexer](https://github.com/openai/codex/blob/254fb6369c0ee81c68cdcf0c996116e7156410a4/codex-rs/thread-store/src/local/thread_history_materialization.rs#L144-L235) resumes at a saved byte offset and expects the next record number, called an ordinal.

- Changing text while preserving its UTF-8 byte count can leave the index looking current.
- Shortening a record by five bytes moves every later boundary five bytes earlier. Deleting a whole record also shifts later ordinals.
- Appending a turn can advance the checkpoint while earlier turn boundaries remain wrong.

A [fork at a turn](https://github.com/openai/codex/blob/254fb6369c0ee81c68cdcf0c996116e7156410a4/codex-rs/thread-store/src/local/paginated_fork.rs#L119-L182) or [revert](https://github.com/openai/codex/blob/254fb6369c0ee81c68cdcf0c996116e7156410a4/codex-rs/thread-store/src/local/revert_thread.rs#L80-L116) uses those boundaries to choose the inherited history. A stale position can therefore affect a future branch even when the current chat resumes correctly. Preserve [shared prefixes](shared-history.md) and [sync the transcript](../writes/transcript.md) on save.

## Evidence from the Mac

Run [the disposable Codex test](../codex-tests.md) to recheck this behavior after upgrades.

Five disposable chats used ChatGPT’s bundled Codex `0.180.0-alpha.5` and a local mock model. After restart, the next request reflected each JSONL edit or deletion. The app-server transcript kept the original reply even when every JSONL copy changed. Synced saves updated both. These checks exercised the engine and app-server API. The desktop window was outside the test.
