---
summary: "Redesign the editor, preserve drafts across polling, handle locked entries and keep the embedded widget working when markup or imports change."
paths:
  - public/index.html
  - public/app.js
  - public/styles.css
  - public/prefix-reuse.js
  - lib/ui-summary.mjs
  - mcp/server.mjs
---

# Editor and rendering

## Where a redesign crosses boundaries

[HTML](../../public/index.html) supplies the sidebar, editor, inspector and dialogs. [app.js](../../public/app.js) binds IDs at startup, builds session rows in `renderRollouts` and replaces entry cards in `renderEntries`. Each redraw binds handlers to the new elements. Keep session text escaped when interpolating HTML. [Styles](../../public/styles.css) cover both themes and narrow embedded windows.

The standalone server serves modules directly. In [mcp/server.mjs](../../mcp/server.mjs), `widgetHtml` and `browserHtml` replace literal stylesheet and module tags. `bundledAppScript` strips the helper exports and one import, then concatenates scripts. New modules or changed tags can work locally while breaking both plugin views. Update packaging alongside the markup. [MCP tests](../../test/mcp.test.mjs) compile the embedded script and fetch the external page. They do not exercise clicks.

## State that must survive a redraw

- Keep drafts and pending deletions keyed by entry ID in `state`. Filters and pagination hide entries without canceling edits. Save submits both collections across all pages.
- `loadRollouts` polls the sidebar. A changed size, modification time or shared range triggers a reload when idle and clean. Otherwise preserve drafts, mark stale and block saving. A new dependent thread can change locks without touching this file.
- Honor `editable` and `deletable` independently. [UI summaries](../../lib/ui-summary.mjs) shorten large noneditable text. Fetch the full entry by ID for display without changing permissions.

For a smoke test, edit a disposable thread, switch filters, then introduce a dependent session. Confirm the draft survives, save disables and reload shows [shared locks](history/shared-history.md). Check both themes and [all three hosts](hosts.md).
