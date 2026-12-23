---
summary: "Reconcile visible, active and measured tokens. Debug prefix reuse, archived edits and tool pair deletion estimates."
paths:
  - lib/rollout.mjs
  - packages/electron/src/renderer/budget.ts
  - public/prefix-reuse.js
  - public/app.js
---

# Token estimates and prefix reuse

[deriveContextStats](../../../lib/rollout.mjs) estimates active history from the latest compacted base plus eligible later response items. `tokenStats.allVisibleTokens` includes earlier transcript cards. Summing cards double counts some compacted material and misses items without cards.

The [React estimate](../../../packages/electron/src/renderer/budget.ts) adds the active draft token difference to the last measured input or the local active estimate, and separately to full history. The React hosts omit cache analysis and inactive entries.

## Legacy browser reference

[renderBudget](../../../public/app.js) keeps the difference between active history and represented active cards, then adds edited card estimates. Filters only change what is displayed. Compare the last positive input usage with the original active estimate to understand the residual attributed to other input. That residual cannot identify inherited messages or reconstruct the next model request.

## Why the prefix can shrink more than the edited text

`derivePrefixSegments` orders model items and associates tool calls with their output's deletion ID. Removing an output can break the prefix at the earlier call. Editing only the output preserves the call.

[analyzePrefixReuseState](../../../public/prefix-reuse.js) stops at the first affected segment and can credit a common text prefix within it. A change confined to inactive entries leaves the active prefix intact. This is a local estimate using UTF-8 bytes, independent of measured cache hits.

Compare [prefix tests](../../../test/prefix-reuse.test.mjs) with [record projections](entries.md) when an entry changes scope or ownership.
