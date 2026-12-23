---
summary: "Trace direct saves, backup versions, restore checks, races, shared history rejection and atomic replacement. Identify which layer owns each check."
paths:
  - lib/rollout.mjs
  - lib/backups.mjs
  - lib/safe-replace.mjs
  - lib/shared-history.mjs
  - server.mjs
---

# Save, backup and restore

[Server routes](../../../server.mjs) require offline editing for save and restore. Preview can create manual backups. Check [launch modes](../hosts.md) for disabled controls.

## Save

[Safe save](../../../lib/rollout.mjs) rereads the file, checks expected hash, idle state, quiet period and structural validity. It applies patches before deletions, serializes and reparses the result, checks thread identity, then checks the [shared prefix](../history/shared-history.md). A fresh modification time can produce `NOT_QUIET` even after the last turn ended.

## Backups and restore

The save route passes `ensureOriginalBackup` to save. It keeps the first original per thread. Later intermediate states require manual backups. Calling `safeSave` directly without that writer creates a sibling backup instead.

[readBackup](../../../lib/backups.mjs) resolves a version from metadata and checks directory containment, length, digest, structure and thread ID. Restore also checks the target hash and idle state, requires matching history mode and base, then validates the shared prefix. Restore replaces the current file without automatically preserving an intermediate version.

## Replacement

Save and restore write an exclusive temporary file beside the target. The callers recheck hash and idle state immediately before replacement. Despite its name, [replaceFileVerified](../../../lib/safe-replace.mjs) handles rename and retry only. It does not compare hashes or lock out concurrent writers. On persistent contention it raises `FILE_BUSY`. Preserve the original and avoid in-place writes.

Use [server tests](../../../test/server.test.mjs), [race and backup tests](../../../test/rollout.test.mjs) plus [conflicting history tests](../../../test/history-and-titles.test.mjs).
