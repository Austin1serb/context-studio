---
summary: "Trace direct saves, backup versions, restore checks, races, shared history rejection and atomic replacement. Identify which layer owns each check."
paths:
  - src/main/history/rollout.mjs
  - src/main/history/transcript.mjs
  - src/main/history/backups.mjs
  - src/main/history/studio.mjs
  - src/main/history/safe-replace.mjs
  - src/main/history/shared-history.mjs
  - src/main/history/worker.ts
---

# Save, backup and restore

The [history worker](../../../src/main/history/worker.ts) applies the same write checks to Electron and browser development. Check [launch modes](../hosts.md) for path and client restrictions.

For an indexed chat, Save and Restore change the current rollout JSONL and that segment’s rows in `thread_history_1.sqlite`. They read `state_5.sqlite` to verify the active path. Legacy sessions use the file alone. See [what Codex reads on resume](../history/model-context.md) and [how transcript sync works](transcript.md).

## Save

[Safe save](../../../src/main/history/rollout.mjs) rereads the file, checks expected hash, idle state, quiet period and structural validity. It applies patches before deletions, serializes and reparses the result, checks thread identity, then checks the [shared prefix](../history/shared-history.md). A fresh modification time can produce `NOT_QUIET` even after the last turn ended.

## Backups and restore

Both React hosts use `createVersion` before a save or restore. The first version is the original, then automatic versions retain intermediate states. Manual backups are available in Settings. `ensureOriginalBackup` keeps the first original per session path. Indexed backups include a hashed `.index.json` sidecar containing just this segment's items and turns. Indexed restore refuses older file-only backups, so the first synced save keeps a restorable version alongside any older original. Calling `safeSave` directly without that writer creates a sibling file backup instead.

Settings can permanently delete one original, manual or automatic version after confirmation. The worker verifies the session and thread. `removeBackupFiles` derives filenames from the configured backup directory and validated ID, checks metadata and rejects redirected paths. It removes the JSONL and any indexed snapshot before the metadata so a failed deletion can be retried. Deleting a version does not edit the session or its live SQLite rows. After deleting the original, the next save or restore can establish a new original from the then-current segment.

[readBackup](../../../src/main/history/backups.mjs) resolves a version from metadata and checks directory containment, length, digest, structure and thread ID. Restore checks the target hash and idle state, requires matching history mode and base, validates the shared prefix and creates a version of the current file before replacement.

## Replacement

Save and restore write an exclusive temporary file beside the target. The callers recheck hash and idle state immediately before replacement. Despite its name, [replaceFileVerified](../../../src/main/history/safe-replace.mjs) handles rename and retry only. It does not compare hashes or lock out concurrent writers. On persistent contention it raises `FILE_BUSY`. Preserve the original and avoid in-place writes.

Use [browser bridge tests](../../../tests/integration/browser.test.mjs), [race and backup tests](../../../tests/unit/rollout.test.mjs) plus [conflicting history tests](../../../tests/unit/history-and-titles.test.mjs).
