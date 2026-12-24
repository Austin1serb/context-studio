---
summary: "Locate React editor state, preserve drafts across polling and handle locked entries."
paths:
  - src/main/history/ui-summary.mjs
  - src/main/history/studio.mjs
  - src/renderer/
---

# Editor and rendering

## Shared React renderer

[App](../../src/renderer/app.tsx) composes the [shell](../../src/renderer/shell/) and the active editor. [useNavigation](../../src/renderer/shell/use-navigation.ts) controls panel visibility, drawer state and keyboard shortcuts. [useStudio](../../src/renderer/use-studio.ts) owns drafts, polling, stale checks and the unload guard.

[Editor](../../src/renderer/editor/editor.tsx) applies filters and builds the timeline. [EntryList](../../src/renderer/editor/entry-list.tsx) renders entries in batches. [useEntryExpansion](../../src/renderer/editor/use-entry-expansion.ts) tracks open rows, temporary search expansions and full text loaded for the current document hash. Entries start collapsed. The header toggles text independently of deletion and reset. Collapsing a draft or filtering it out retains edits. Both React hosts receive active entries including protected and compacted content. The full-history total includes inactive entries.

[Settings](../../src/renderer/settings/settings.tsx) presents appearance, backups and version history. [Conversation info](../../src/renderer/sidebar/conversation-info.tsx) reads inactive thread details through `window.studio.open` without switching the editor or discarding a draft. Check the [desktop UI test](../../tests/e2e/desktop.mjs) when changing these behaviors.

Use the [project Geist skill](../../.agents/skills/geist/SKILL.md) for desktop visuals and interaction conventions. The [shared controls](../../src/renderer/ui/controls.ts) are exercised in the [playground](../../src/renderer/playground/playground.tsx). In development, open the **Design system** book icon beside Settings to check light and dark appearance without closing the loaded document. The [Icons tab](../../src/renderer/playground/icons.tsx) searches the installed icon exports. Activate an icon to copy its name. The Transitions tab demonstrates disclosures, modals, drawers and toast stacking with system motion preferences.

## Conversation timeline

[buildTimeline](../../src/renderer/editor/timeline.ts) walks active entries in stored order. Each consecutive run of **Compacted context** or **Shared history** starts collapsed. Compacted entries that are also shared appear once under Compacted context and keep their locks. A lock on deletion alone or a history error does not make an entry part of Shared history.

In **All**, three or more consecutive generic `exec`, `js` or `wait` outputs in current activity collapse into **Tool outputs**. Recognized actions, other entries and history boundaries break the run. **Tools** shows these results individually alongside other tool activity. **Editable** matches the pencil indicator across entry types. It excludes pending deletions and keeps text that can be edited even when deletion is locked. [Timeline tests](../../tests/unit/timeline.test.mjs) cover grouping before search, filters, order and totals.

[EntryGroup](../../src/renderer/editor/entry-group.tsx) renders all three group types. Each group pages independently and opens to reveal the entry headers. The image indicator counts images across the whole group, even beyond the first page. The token estimate includes edits and excludes pending deletions. Search and type filters temporarily open matching groups and show the match count against the full group size. Clearing filters restores the previous group state. Automatic refreshes of the same file keep the editor mounted.

[Tool presentation](../../src/renderer/editor/tool-presentation.ts) maps optional [activity hints](history/entries.md#tool-activity) to a Geist icon and label. Unknown tools keep their original name and terminal icon. Hover a recognized label to see the tool name. Search matches both names. **Tool outputs** includes read-only web and image actions.

## Appearance and notifications

The [appearance hook](../../src/renderer/shell/use-appearance.ts) stores the selected theme in `studio.appearance` in each host’s local storage. System follows OS changes. The running indicator is a ring in the thread list, or in the header when the list is hidden. Hover and keyboard focus crossfade the status into the info button. The active thread’s subagent toggle and the list below it animate independently through the shared Collapse. Closed regions are inert. Version history includes confirmed [backup deletion](writes/persistence.md).

Use [useToast](../../src/renderer/ui/toast.tsx) for operation results. The provider moves one portal between the document and the active native dialog. A manual popover keeps the controls in the dialog’s focus trap while anchoring notifications to the window during animations. Each call creates an independent notice, including repeated messages. The latest three are visible. Hover or keyboard focus expands the stack and pauses the timers. [History feedback](../../src/renderer/editor/use-history-notice.ts) groups polling updates by thread and issue. A blocking issue keeps a Reload action until dismissed or resolved. Both reload controls use the same draft guard. Dismissing the notification leaves the reason on the toolbar control and keeps Save disabled.

## State that must survive a redraw

- Keep drafts and pending deletions keyed by entry ID in the draft. Save includes edits and deletions even when scrolling or filtering hides entries.
- `refresh` in `useStudio` polls the thread list. Follow the [active file](history/discovery.md#which-file-appears-in-threads) for the open conversation ID when Codex confirms it. Otherwise match the exact open path.
- A changed path, size, modification time or shared range triggers a reload when idle and clean. A new dependent thread can change locks without touching the open file. Switching files resets the editor because entry IDs can repeat across files.
- If the thread is running or has a draft when a change arrives, preserve edits on the original file, mark it stale and block saving. Both Reload controls target the active file and ask before discarding edits.
- Honor `editable` and `deletable` independently. [UI summaries](../../src/main/history/ui-summary.mjs) shorten large noneditable text and hide long image data URLs. Request [image previews](history/entries.md#image-previews) or full text by entry ID and document hash. Keep placeholders out of editable drafts.

For a smoke test, edit a disposable thread, switch filters, then introduce a dependent session. Confirm the draft survives, save disables and reload shows [shared locks](history/shared-history.md). Check both themes and [both launch modes](hosts.md).
