---
summary: "Reconcile active context, full history, measured input and the effect of unsaved edits on token counts."
paths:
  - src/main/history/rollout.mjs
  - src/main/history/studio.mjs
  - src/renderer/editor/budget.ts
---

# Token estimates

[projectActiveContext](../../../src/main/history/rollout.mjs) estimates active history from the latest compacted base plus eligible later response items. Read-only [web and image actions](entries.md#tool-activity) reuse their response item estimates. `tokenStats.allVisibleTokens` still sums the underlying document entries, including earlier transcript cards. Summing timeline rows can double count compacted material and miss items without cards.

[studioSummary](../../../src/main/history/studio.mjs) retains these totals and selects the last positive input usage, but sends only active entries. [calculateBudget](../../../src/renderer/editor/budget.ts) adds the token change from every active draft to measured input or the local active estimate, and separately to full history. Changing filters must leave both counts unchanged.

Text edits use a UTF-8 byte estimate. The token delta for deletions uses entry tokens, so it can differ from the actual effect of deleting a paired call and its output. The meter uses the reported model limit or the session fallback. Check [budget tests](../../../tests/unit/budget.test.mjs) and [compaction fixtures](../../../tests/unit/rollout.test.mjs).
