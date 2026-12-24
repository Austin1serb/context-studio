# Decision Log

Preserve major historical reasoning that helps a future agent understand why the project took its current direction.

Add an entry when a significant decision, reversal, discovery, rejected approach, validation, or lesson from real usage would be useful to understand later and its reasoning is not obvious from the current code, wiki, or Git history.

Do not use this as a changelog. Routine implementation changes, wiki maintenance, generated output, and tests run do not belong here.

Format:

```markdown
## YYYY-MM-DD — Short description

[What changed in the project's direction or understanding, why, and any rejected alternative or discovered constraint worth preserving.]
```

## 2026-12-22 | Keep local edits available on shared threads

A fork can itself supply history to another thread. Locking every fork would prevent useful cleanup of independent messages. Protect the referenced records and any action that would rewrite them. Some local segments begin well after the split, so the divider says “After fork” and makes no claim about the exact split point. Inherited records stay outside the editor.

## 2026-12-22 | Use one local browser editor

The owner uses the standalone website and chose offline editing over running a separate Codex task to coordinate live reloads. This keeps one server and one write path. The editor cannot unload a conversation held by a running client, so saves and restores require closing Codex first.

## 2026-12-22 | Sync the local transcript on save

Keep transcript sync even though [editing active JSONL alone changed the next model request](pages/history/model-context.md). The old reply remained visible through the app-server API. Continuing the thread advanced the index checkpoint but left earlier turn positions stale. Codex reuses those positions for forks and reverts. Save therefore updates the selected segment’s display records and index together.

## 2026-12-23 | Keep one editor and one history worker

Electron replaced the standalone website. The React browser preview once depended on a second server with separate write and backup paths. Keeping both risked testing different behavior from the desktop app. Vite now adapts the same named requests to the same worker for browser development. Keep separate checks for the real Electron preload and sender boundary.

## 2026-12-23 | Keep Code Mode exec labels literal

In a real conversation the JavaScript classifier recognized none of 121 `exec` rows. Nested commands had independent IDs, and Codex marked every shell action in the sample as unknown. Matching identical outputs could suggest a shell call but could not establish its purpose. Use [explicit tool names and structured actions](pages/history/entries.md#tool-activity) for labels.
