---
summary: "Reconcile active context, full history, measured input and the effect of unsaved edits on token counts."
paths:
  - src/main/history/rollout.mjs
  - src/main/history/images.mjs
  - src/main/history/studio.mjs
  - src/renderer/editor/budget.ts
---

# Token estimates

[projectActiveContext](../../../src/main/history/rollout.mjs) estimates active history from the latest compacted base plus eligible later response items. Read-only [web and image actions](entries.md#tool-activity) reuse their response item estimates. `tokenStats.allVisibleTokens` still sums the underlying document entries, including earlier transcript cards. Summing timeline rows can double count compacted material and miss items without cards.

[studioSummary](../../../src/main/history/studio.mjs) retains these totals and selects the last positive input usage, but sends only active entries. [calculateBudget](../../../src/renderer/editor/budget.ts) adds the token change from every active draft to measured input or the local active estimate, and separately to full history. Changing filters must leave both counts unchanged.

Text edits use a UTF-8 byte estimate. The token delta for deletions uses entry tokens, so it can differ from the actual effect of deleting a paired call and its output. The meter uses the reported model limit or the session fallback. Check [budget tests](../../../tests/unit/budget.test.mjs) and [compaction fixtures](../../../tests/unit/rollout.test.mjs).

## Image estimates

The header uses the last positive Codex input measurement when available. Each card uses a local estimate. [Image accounting](../../../src/main/history/images.mjs) follows the local Codex implementation in `codex-rs/core/src/context_manager/history.rs`. For original detail, multiply the original width and height in 32-pixel patches, rounding each dimension up. Cap the result at 10,000 tokens. A 960 × 640 image uses 30 × 20 = 600 tokens. An original file reference with unknown dimensions uses the cap.

Other structured images and unreadable inline headers use 1,844 tokens each. A native generation call adds the estimated revised prompt and 1,844 tokens for a nonempty result. The size of the [thumbnail](entries.md#image-previews) has no effect. A data URL sent as literal text still contributes its full text estimate. See the [image fixtures](../../../tests/unit/images.test.mjs).
