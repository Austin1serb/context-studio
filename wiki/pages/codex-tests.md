---
summary: "Run disposable Codex scenarios through browser HTTP and Electron preload to verify transcript sync, restore and model replay."
paths:
  - tests/integration/
  - tests/e2e/
  - package.json
---

# Disposable Codex conversations

Install dependencies with `npm ci` at the repository root. Use macOS with Node 24.2+ and ChatGPT installed. The [shared script](../../tests/integration/codex.mjs) runs each adapter with its own temporary home, backup directory and mock model. No credentials or live chats are needed.

- For history, IPC or transport changes, run the browser scenario while iterating. Include the Electron scenario after the batch is settled. `npm run test:codex` runs both hosts and builds Electron.
- Run `npm run test:codex:browser` for the [HTTP adapter](../../tests/integration/browser.mjs). It starts the real Vite preview and uses the renderer's client against the bound port. It does not click through a browser window.
- Run `npm run test:codex:electron` for the [preload adapter](../../tests/integration/electron.mjs). It builds Electron and checks the real isolated window and sender restrictions.
- Run `npm run check` for lint, unit and [browser bridge](../../tests/integration/browser.test.mjs) tests, type checking, a build and the [desktop UI tests](../../tests/e2e/desktop.mjs). These cover appearance at 420, 768 and 1440px, theme overrides, toast actions and stacking, reduced motion, disclosure, filtering, keyboard navigation, backup creation and confirmed deletion, draft retention, close and quit prompts, and stale drafts when a compressed dependent appears.

Run `npm test` for [timeline tests](../../tests/unit/timeline.test.mjs) covering group order, overlapping locks, filters and draft totals. The desktop UI test also opens a compacted group with the keyboard and checks that its entries start collapsed.

## Where to debug

- **Generation** uses `/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex`. See `config.toml` setup and `mock` for local Responses SSE events. Close stdin or `exec` waits.
- **Transcript** comes from `thread/items/list`. Each `rpc()` restarts `app-server`, sends `initialize` with `experimentalApi`, verifies `codexHome`, then sends `initialized`. After `thread/fork`, editing and restoring the child, then deleting its original backup, must leave parent bytes unchanged.
- **Model input** comes from the next POST’s `input` in `resume()`. Expect the edited reply without deleted reasoning or tools. The final JSONL-only edit should change model input while display text stays stale. If that changes, recheck [replay](history/model-context.md) before changing [sync](writes/transcript.md).
