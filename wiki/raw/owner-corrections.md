---
summary: "Dated, explicit owner corrections to agent coding style, engineering decisions, and implementation practices."
---

# Owner Corrections

<!-- Append entries as: ## YYYY-MM-DD — Topic; then a concise correction and relevant context. Preserve existing entries. -->

## 2026-12-22 — Local browser annotations

For this single-user local editor, remove the browser CSP instead of maintaining a stylesheet hash for Codex annotations.

The owner also requested removal of the local server's Host and Origin checks.

## 2026-12-22 — Standalone frontend migration

The MCP server has already been removed. Plan the frontend migration for the standalone browser editor only.

## 2026-12-23 — Electron migration order

Reuse the JavaScript history engine off the main thread until desktop parity with dda2b39. Then port it incrementally to strict TypeScript. Exercise both HTTP and the real preload bridge with shared disposable Codex scenarios. Validate IPC senders and arguments, isolate and sandbox the renderer, and keep offline authorization in the backend. Protect drafts on close and quit before parity review.

## 2026-12-23 — Redesign before engine conversion

Complete the Geist design system, componentization and full desktop redesign before starting the history engine's TypeScript migration.

## 2026-12-23 — Simplify the React editor

Remove the explicit offline editing mode. Keep manual backups in Settings, full-history token counts and active read-only context. Move IDs and paths to copyable conversation info. Keep subagents collapsed with animated disclosure and follow the system theme.

## 2026-12-23 — Appearance and editor feedback

Allow light and dark overrides in Settings. Use Geist toasts for user messages instead of banners between the usage meter and editor. Show a spinner for running threads and place the sidebar control to the right of the brand, with a divider aligned to the drawer.

## 2026-12-23 — Browser iteration and motion

Use the browser preview during UI iteration and defer rebuilding Electron until the batch is settled. Keep transition durations, easing and icon sizing in the shared Geist system. Animate the active thread’s subagent control and the transition from timestamp or spinner to the info icon.

## 2026-12-23 — Feature complexity

While reviewing how often the editor categorizes `exec` calls, the owner set a project-wide rule. Do not support a feature if its implementation is overly complex and fragile.

## 2026-12-23 — Tool labels

Remove JavaScript parsing and speculative command classification. Keep labels that explicit tool names and Codex metadata can reliably identify.

## 2026-12-24 — Entry list colors

The owner rejected the role-symbol color treatment and asked to revisit the entry list against Vercel’s live dashboard. Check role and state colors together in the list when reviewing this UI.

## 2026-12-24 — Small icon buttons

The owner specified a 14px glyph for `IconButton` with `size="small"`. Apply this in the shared component, including its default small size.

## 2026-12-24 — Read-only entry actions

After entry status icons were added, the owner asked to restore the disabled amber lock in the action slot for entries that allow neither editing nor deletion.
