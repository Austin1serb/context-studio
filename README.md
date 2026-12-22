<div align="center">

<img src="assets/context-studio-hero.svg" alt="Codex Context Studio" width="100%" />

# Codex Context Studio

**A local, human-in-the-loop workbench for inspecting, budgeting, and carefully editing Codex rollout context.**

**See official token usage and live cache hit rates at a glance.**

[简体中文](README.zh-CN.md) · **English**

[![License: MIT](https://img.shields.io/badge/license-MIT-8ef0c1.svg?style=flat-square)](LICENSE)
[![Node.js 20+](https://img.shields.io/badge/node-%E2%89%A520-59d6a1.svg?style=flat-square)](package.json)
[![Dependencies: zero](https://img.shields.io/badge/runtime_dependencies-0-8bb8ff.svg?style=flat-square)](package.json)
[![Status: beta](https://img.shields.io/badge/status-beta-59d6a1.svg?style=flat-square)](#project-status)

</div>

## English edition for Mac

This fork of [WenhaoHe02/context-studio](https://github.com/WenhaoHe02/context-studio) includes an English editor and a local launcher. Use Node.js 24 for SQLite thread titles and for checking dependencies in compressed sessions. No package installation is required.

### Open in a browser

1. In Finder, double-click **Context Studio.command** in this checkout. You can also run `sh "Context Studio.command"` from the repository directory.
2. Press **Return** for a preview. You can inspect history, try edits and make manual backups. Save and restore stay disabled.
3. To write changes, stop the preview with **Control-C** in Terminal. Finish any active turns and quit ChatGPT, Codex, CLI sessions and IDE integrations using this history. Relaunch and type **EDIT**. This is an explicit offline mode. The launcher cannot verify that every client has closed.
4. Search for a thread or expand **subagents** below a parent. Confirm the name and thread ID before editing. Choose **Tool outputs** to find file reads. **Delete entry** removes both a tool call and its result. Edit a text output to keep only the useful lines.
5. Review **Save changes**, check the idle confirmation and save. The first save keeps the original. Use **Back up** before later edits to preserve an intermediate version. **Restore selected backup** overwrites the current version.
6. Press **Control-C** in Terminal to stop the server before reopening Codex. Closing the browser tab alone leaves the server running.

### What the editor can see

The sidebar uses the saved Codex thread name. If no name is available, it falls back to the subagent label, title or opening prompt. Hover over a truncated name to see it in full.

Search for **Forked** to find explicit forks or **Inherited** for other sessions that load earlier history from another thread. **Shared** marks a source that another session depends on. A fork can also be a source. The editor shows only the local records. A gold bar and lock mark protected entries. Use **Editable**, **Deletable** or **Read-only** to filter them. If only a tool call is shared, you can still edit its local text output, but deleting the pair is disabled.

For paginated sessions, the editor preserves the starting record number declared by Codex. Validation covers the records stored in this file. Before a save or restore, the editor checks local and archived session headers, including compressed files. It blocks changes to records another session inherits. You can still edit later records. If validation fails, the thread header shows the reason and a line number when available.

The list includes up to 250 local, uncompressed `.jsonl` sessions. It skips `.jsonl.zst` files. Subagents show their locally recorded history, which can omit inherited context. Native web searches are not individually removable. The editor cannot display the entire outgoing request or prevent Codex from injecting instructions on a future turn.

For a compacted conversation, check **Compacted** and **Since compaction**. Changes to **Before compaction** generally affect the archive only. Token counts for individual entries are estimates.

### Optional Codex plugin

The launcher works independently. To register and enable the plugin in a local Codex profile, run these commands from the checkout with a recent Codex CLI.

```sh
codex plugin marketplace add "$PWD"
codex plugin add codex-context-studio@context-studio-local
```

Restart Codex. In a separate local controller thread, ask “Open Context Studio.” Select an idle target. Wait for the controller to confirm the save and reload before resuming the target. This requires an MCP Apps host that supports archiving, reopening and navigating local threads. If those controls are unavailable, use offline editing instead. To remove the plugin, run `codex plugin remove codex-context-studio@context-studio-local`.

## Why Context Studio?

Long Codex tasks accumulate messages, reasoning state, tool transactions, skill injections, images, and compaction snapshots. Context Studio turns that opaque JSONL history into a reviewable interface—with structural guardrails around every write.

| Understand | Reduce | Protect |
| --- | --- | --- |
| See model-visible history, compaction boundaries, roles, tools, and official token usage. | Edit allowed text, remove completed whole transactions, and preview the active-context impact. | Recheck idle state, detect races, validate structure, create an immutable original backup, and replace atomically. |

## Highlights

- **Visual rollout explorer** — browse tasks by title, parent/child relationship, lifecycle state, and modification time.
- **Context separated by source** — the latest replacement history, post-compaction additions, and pre-compaction source records each have their own view, followed by independent type filters.
- **Context-aware editing** — edit user/assistant text and matched string tool outputs; structural records stay locked.
- **Safe whole-item deletion** — remove completed reasoning, paired tool/MCP transactions, and pure skill fragments after the latest compaction.
- **Desktop-visible synchronization** — matched compacted messages update or remove their original transcript records too, then the target task is reopened so Desktop rebuilds visible history.
- **Official token calibration** — combine per-item estimates with Codex `token_count` events.
- **Visible cache hit rates** — see official latest-request and cumulative hit rates directly in the sidebar, with cached and uncached input tokens separated.
- **Prefix-reuse impact preview** — detect whether edits only touch the active prompt tail, and show the first changed item plus the estimated reusable local-history prefix in tokens and percent.
- **Backup discipline** — one immutable pre-edit original, followed only by user-requested manual versions.
- **Race-resistant writes** — idle checks, SHA-256 comparison, archive/unload workflow, structural validation, and atomic replacement.
- **Light and dark themes** — responsive three-pane UI with a fast localhost browser workbench.
- **Zero runtime dependencies** — built on Node.js standard-library APIs.

## Safety model

```mermaid
flowchart LR
    A[Open idle rollout] --> B[Parse and classify]
    B --> C[Human reviews changes]
    C --> D[Stage edit]
    D --> E[Archive and unload task]
    E --> F[Recheck hash and structure]
    F --> G[Atomic replacement]
    G --> H[Unarchive and verify]
```

Context Studio deliberately protects:

- developer and system instructions;
- tool schemas and dynamic tool definitions;
- session metadata, thread IDs, ordinals, timestamps, turn context, and world state;
- call IDs, tool names, non-string output structures, and encrypted reasoning metadata;
- incomplete turns and stale files.

The guarded inspect, edit, backup, and restore workflows are stable on the tested Windows setup. Codex's on-disk format can still change between Codex releases, and rollouts or backups may contain prompts, source code, credentials, local paths, and sensitive tool output.

## Quick start

### Requirements

- Node.js 20 or newer
- Codex Desktop for the embedded MCP App workflow
- Windows for the currently tested path; macOS and Linux are experimental

### Standalone inspection

```bash
git clone https://github.com/Austin1serb/context-studio.git
cd context-studio
npm test
npm start
```

The server binds to `127.0.0.1` only. Standalone mode supports inspection and manual backups. Direct save and restore are disabled by default because a browser process cannot safely unload a task held in Codex app-server memory.

Windows launcher:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\start-context-studio.ps1
```

macOS/Linux launcher (experimental):

```bash
sh ./scripts/start-context-studio.sh
```

### Codex plugin

The plugin entry points are:

```text
.codex-plugin/plugin.json
.mcp.json
mcp/server.mjs
```

Install the repository through a local Codex marketplace or the plugin-development workflow supported by your Codex release. Open Context Studio from a separate controller task and select only an idle target task—never the controller task hosting the app.

The embedded workflow stages a write, asks Codex to archive/unload the target, commits the checked bytes, unarchives the task, verifies the final hash, and opens the target so Desktop rebuilds its visible turns from the edited rollout.

## What can be changed?

| Record | Edit text | Delete whole item | Notes |
| --- | :---: | :---: | --- |
| User / assistant message | ✅ | ✅ | Completed history only for deletion |
| Matched string tool output | ✅ | ✅ | Call and output are deleted together |
| Reasoning state | ❌ | ✅ | Completed, post-compaction item only |
| Pure `<skill>` context | ❌ | ✅ | Whole fragment only |
| Developer / system context | ❌ | ❌ | Permanently protected |
| IDs, calls, schemas, world state | ❌ | ❌ | Structural context |

Changes before the latest compaction update the archival log but usually do not reduce the active model input. Active budgeting follows the replacement history and post-compaction suffix.

## Token and cache statistics

Per-item token values are explicitly estimates. The budget panel uses the latest non-zero official input usage event when available and avoids counting pre-compaction history twice.

Cache hit rate uses official rollout data:

```text
cache hit rate = cached_input_tokens / input_tokens
```

The UI reports both the latest request and cumulative session rate. Without a usable `token_count` event, it displays “unavailable” rather than inventing a value. External system prompts, tool schemas, memory, skill injection, and future Codex transformations cannot be reconstructed exactly from rollout text alone.

The prefix-reuse preview compares replacement history and the post-compaction suffix in their actual model order. Editing the final item or deleting a contiguous tail reports “tail only”; retaining old items after the first change reports a broken middle prefix. This is a conservative local estimate, not proof that a server-side cache entry still exists, and it excludes context injected outside the JSONL.

## Backups

- The first successful edit creates one immutable original snapshot.
- Later saves do **not** create automatic backup versions.
- Manual backup creates an explicit version.
- Restore does not create another backup automatically.
- `CONTEXT_STUDIO_BACKUP_DIR` can move backups to a separately protected directory.

## Recovery mode

Only when Codex is completely closed, standalone direct writes can be enabled for recovery:

```bash
CONTEXT_STUDIO_ALLOW_DIRECT_WRITE=1 npm start
```

PowerShell:

```powershell
$env:CONTEXT_STUDIO_ALLOW_DIRECT_WRITE = "1"
npm start
```

Never expose the HTTP server, recovery mode, or a Codex session directory to a LAN or the public internet.

## Architecture

```text
public/                 Browser UI
mcp/server.mjs          Embedded MCP App and guarded host workflow
server.mjs              Standalone localhost server
lib/rollout.mjs         Parser, classifier, token accounting, serializer
lib/staged-actions.mjs  Archive/commit/verify staging protocol
lib/backups.mjs         Immutable original and manual versions
lib/discovery.mjs       Task discovery and lifecycle checks
test/                   Synthetic rollout safety tests
```

## Platform support

| Platform | Status |
| --- | --- |
| Windows | Primary and tested |
| macOS | Experimental; community testing welcome |
| Linux | Experimental; community testing welcome |

## Project status

Context Studio is in beta. Its guarded inspect, edit, backup, restore, token-budget, and browser-workbench workflows are stable on the tested Windows setup. The fork feature remains disabled in both UI and backend while registered-task and subagent-reuse semantics are redesigned.

Planned work:

- dedicated memory classification and visibility;
- safer registered-task fork semantics;
- macOS/Linux integration testing;
- richer token-history visualization;
- fixtures for future Codex rollout-format changes.

## Development

```bash
npm test
python /path/to/plugin-creator/scripts/validate_plugin.py .
```

Tests use temporary synthetic rollouts and must never target a real Codex session directory.

## Contributing

Contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request. Please report vulnerabilities through the private process in [SECURITY.md](SECURITY.md), and never attach a real rollout or unredacted log to a public issue.

## License

[MIT](LICENSE) © 2026 [Wenhao He](https://github.com/WenhaoHe02)
