---
summary: "Trace direct saves, backup versions, restore checks, races, shared history rejection and atomic replacement. Identify which layer owns each check."
paths:
  - lib/rollout.mjs
  - lib/transcript.mjs
  - lib/backups.mjs
  - lib/safe-replace.mjs
  - lib/shared-history.mjs
  - server.mjs
---

# Save, backup and restore

[Server routes](../../../server.mjs) require offline editing for save and restore. Preview can create manual backups. Check [launch modes](../hosts.md) for disabled controls.

For an indexed chat, Save and Restore change the current rollout JSONL and that segment’s rows in `thread_history_1.sqlite`. They read `state_5.sqlite` to verify the active path. Legacy sessions use the file alone. See [what Codex reads on resume](../history/model-context.md) and [how transcript sync works](transcript.md).

## Save

[Safe save](../../../lib/rollout.mjs) rereads the file, checks expected hash, idle state, quiet period and structural validity. It applies patches before deletions, serializes and reparses the result, checks thread identity, then checks the [shared prefix](../history/shared-history.md). A fresh modification time can produce `NOT_QUIET` even after the last turn ended.

## Backups and restore

The save route passes `ensureOriginalBackup` to save. It keeps the first original per session path. Indexed backups include a hashed `.index.json` sidecar containing just this segment's items and turns. Indexed restore refuses older file-only backups, so the first synced save keeps a restorable version alongside any older original. Later intermediate states require manual backups. Calling `safeSave` directly without that writer creates a sibling file backup instead.

[readBackup](../../../lib/backups.mjs) resolves a version from metadata and checks directory containment, length, digest, structure and thread ID. Restore also checks the target hash and idle state, requires matching history mode and base, then validates the shared prefix. Restore replaces the current file without automatically preserving an intermediate version.

## Replacement

Save and restore write an exclusive temporary file beside the target. The callers recheck hash and idle state immediately before replacement. Despite its name, [replaceFileVerified](../../../lib/safe-replace.mjs) handles rename and retry only. It does not compare hashes or lock out concurrent writers. On persistent contention it raises `FILE_BUSY`. Preserve the original and avoid in-place writes.

Use [server tests](../../../test/server.test.mjs), [race and backup tests](../../../test/rollout.test.mjs) plus [conflicting history tests](../../../test/history-and-titles.test.mjs).
