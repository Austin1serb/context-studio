---
summary: "Locate React editor state and the browser reference, preserve drafts across polling and handle locked entries."
paths:
  - public/index.html
  - public/app.js
  - public/styles.css
  - public/prefix-reuse.js
  - lib/ui-summary.mjs
  - lib/studio.mjs
  - server.mjs
  - packages/electron/src/renderer/
---

# Editor and rendering

## Electron editor

[useStudio](../../packages/electron/src/renderer/useStudio.ts) owns draft maps, the session poll, stale checks and the unload guard. [Editor](../../packages/electron/src/renderer/Editor.tsx) owns filters, incremental scrolling and entry disclosure. Entries start collapsed. The header toggles the text independently of deletion and reset. Collapsing a draft retains its edits. Both React hosts receive active entries including protected and compacted content. The full-history total includes inactive entries. [Settings and info](../../packages/electron/src/renderer/Details.tsx) hold backups and copyable identifiers. Changing a filter must preserve offscreen edits. Check the [desktop UI test](../../packages/electron/scripts/check-desktop.mjs) when changing these behaviors.

Use the [project Geist skill](../../.agents/skills/geist/SKILL.md) for desktop visuals and interaction conventions. The [shared controls](../../packages/electron/src/renderer/ui/controls.tsx) are exercised in the [playground](../../packages/electron/src/renderer/Playground.tsx). In development, open the **Design system** book icon beside Settings to check light and dark appearance without closing the loaded document. The Transitions tab demonstrates the shared disclosure, modal and drawer with system motion preferences.

## Browser reference

[HTML](../../public/index.html) supplies the sidebar, editor, inspector and dialogs. [app.js](../../public/app.js) binds IDs at startup, builds session rows in `renderRollouts` and replaces entry cards in `renderEntries`. Each redraw binds handlers to the new elements. Keep session text escaped when interpolating HTML. [Styles](../../public/styles.css) cover both themes and narrow browser windows.

[server.mjs](../../server.mjs) serves assets from `public/` directly. `api` uses same-origin HTTP. `startStudio` enables saving only when `/api/config` explicitly reports `directWriteEnabled`. The sync confirmation requires `synced` from the [save route](writes/transcript.md). Restart the server after backend changes.

## State that must survive a redraw

- Keep drafts and pending deletions keyed by entry ID in `state`. Filters and pagination hide entries without canceling edits. Save submits both collections across all pages.
- `loadRollouts` polls the sidebar. A changed size, modification time or shared range triggers a reload when idle and clean. Otherwise preserve drafts, mark stale and block saving. A new dependent thread can change locks without touching this file.
- Honor `editable` and `deletable` independently. [UI summaries](../../lib/ui-summary.mjs) shorten large noneditable text. Fetch the full entry by ID for display without changing permissions.

For a smoke test, edit a disposable thread, switch filters, then introduce a dependent session. Confirm the draft survives, save disables and reload shows [shared locks](history/shared-history.md). Check both themes and [both launch modes](hosts.md).
