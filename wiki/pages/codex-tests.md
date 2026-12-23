---
summary: "Run disposable Codex scenarios through browser HTTP and Electron preload to verify transcript sync, restore and model replay."
paths:
  - scripts/check-codex.mjs
  - package.json
  - packages/electron/scripts/
  - packages/electron/package.json
---

# Disposable Codex conversations

Use macOS with Node 24 and ChatGPT installed. The [shared script](../../scripts/check-codex.mjs) runs each adapter with its own temporary home, backup directory and mock model. No credentials or live chats are needed.

- From the repo root, `npm run test:codex` exercises the browser HTTP API.
- From `packages/electron/` after `npm ci`, `npm run test:codex` builds the app and runs those assertions through the renderer's [actual preload bridge](../../packages/electron/scripts/codex-adapter.mjs). Check both adapters after changing the engine.
- In the same package, `npm run check` also tests system appearance at 420px, 768px and 1440px, drawer placement, reduced motion, subagent and entry expansion, draft retention, active compaction, manual and automatic backups, local fonts, keyboard navigation, React controls, close and quit prompts, and a draft that becomes stale when a compressed dependent appears. See the [desktop instructions](../../packages/electron/README.md).

## Where to debug

- **Generation** uses `/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex`. See `config.toml` setup and `mock` for local Responses SSE events. Close stdin or `exec` waits.
- **Transcript** comes from `thread/items/list`. Each `rpc()` restarts `app-server`, sends `initialize` with `experimentalApi`, verifies `codexHome`, then sends `initialized`. After `thread/fork`, editing and restoring the child must leave parent bytes unchanged.
- **Model input** comes from the next POST’s `input` in `resume()`. Expect the edited reply without deleted reasoning or tools. The final JSONL-only edit should change model input while display text stays stale. If that changes, recheck [replay](history/model-context.md) before changing [sync](writes/transcript.md).
