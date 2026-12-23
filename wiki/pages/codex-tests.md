---
summary: "Use `npm run test:codex` on macOS to check Save, restart, fork locks, restore and the next model request."
paths:
  - scripts/check-codex.mjs
  - package.json
---

# Disposable Codex conversations

Run `npm run test:codex` from the repo on macOS with Node 24 and ChatGPT installed. The [script](../../scripts/check-codex.mjs) tests Studio’s API and ChatGPT’s bundled engine in a temporary home. No credentials, live chats or desktop UI needed.

## Where to debug

- **Generation** uses `/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex`. See `config.toml` setup and `mock` for local Responses SSE events. Close stdin or `exec` waits.
- **Transcript** comes from `thread/items/list`. Each `rpc()` restarts `app-server`, sends `initialize` with `experimentalApi`, verifies `codexHome`, then sends `initialized`. After `thread/fork`, editing and restoring the child must leave parent bytes unchanged.
- **Model input** comes from the next POST’s `input` in `resume()`. Expect the edited reply without deleted reasoning or tools. The final JSONL-only edit should change model input while display text stays stale. If that changes, recheck [replay](history/model-context.md) before changing [sync](writes/transcript.md).
