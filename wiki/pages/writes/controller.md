---
summary: "Debug plugin saves stuck at staged, committed or complete. Follow the request ID across archive, commit, unarchive, verification and Desktop refresh."
paths:
  - mcp/server.mjs
  - lib/staged-actions.mjs
  - skills/context-studio/SKILL.md
---

# Controller and Desktop reload

A separate controller task unloads the target from Codex before replacing its rollout. The controller must stay open. Keep the [controller instructions](../../../skills/context-studio/SKILL.md), `hotReloadPrompt` in [staged-actions.mjs](../../../lib/staged-actions.mjs) and [MCP tools](../../../mcp/server.mjs) aligned.

| State | What has happened | Next check |
| --- | --- | --- |
| `staged` | Save preview or backup selection passed. The request contains the target ID and original hash. The returned summary still describes the current file. | Confirm the host received the prompt. Archive the target successfully before calling `commit_staged_context_action` with the request ID. |
| `committed` | The server located the archived file by thread ID, checked it again and ran [save or restore](persistence.md). | Always unarchive after the commit attempt, even on failure. After success, call `verify_staged_context_action` with the same request ID. |
| `complete` | The active file matches the committed hash, is idle and passes validation. | Navigate to the target so Desktop rebuilds the visible transcript. If navigation fails, reopen the verified thread separately. |

The path changes during archive. `resolveThreadRollout` searches the appropriate root by filename suffix and confirms header identity. A cached source path cannot substitute for the archived lookup. A repeated commit for a recorded committed or complete request returns the existing state.

Stage files under `PLUGIN_DATA/staged-actions` or the Codex home fallback contain private patches. Keep them out of reports. For missing prompts, trace the [external browser queue](../hosts.md). [Staging tests](../../../test/rollout.test.mjs) simulate moves between roots. [MCP tests](../../../test/mcp.test.mjs) cover bridge packaging and tool visibility. Neither exercises a live Desktop reload.
