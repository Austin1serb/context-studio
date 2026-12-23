---
summary: "Start the local server, diagnose preview and offline edit mode, and run tests with an isolated Codex home."
paths:
  - Context Studio.command
  - server.mjs
  - public/app.js
  - lib/home.mjs
---

# Local server and launch modes

[Context Studio.command](../../Context%20Studio.command) starts [server.mjs](../../server.mjs) on a free loopback port. Return forces preview. Typing `EDIT` explicitly enables offline writes. With `npm start`, the server reads `CONTEXT_STUDIO_ALLOW_DIRECT_WRITE` once at startup and defaults to preview. Closing the browser leaves that process running.

- Preview allows inspection, draft edits and manual backups. The server rejects save and restore with `PREVIEW_ONLY`, even if a client bypasses the buttons.
- Offline editing requires closing every Codex client first. The launcher cannot verify that step. A running client can retain the old conversation in memory. Stop the editor before reopening Codex.
- If actions are unavailable, check `/api/config`, then `updateDirtyState` and `updateRestoreState` in [app.js](../../public/app.js). See [persistence](writes/persistence.md) for backend checks.

The server listens on 127.0.0.1 and accepts requests regardless of Host or Origin. POST bodies are parsed as JSON. The page omits CSP so Codex can inject its annotation styles. Rollout path validation accepts regular JSONL files. A custom discovery root only changes listing scope.

## Reproduce in isolation

For real conversations with a mock model, run [the bundled Codex test](codex-tests.md). The setup below uses synthetic files.

[Home resolution](../../lib/home.mjs) uses `CODEX_HOME` or the user's Codex directory. Use Node 24 for built-in SQLite and Zstandard support. Missing SQLite can silently change [sidebar titles](history/discovery.md). Missing decompression can block shared history checks.

Run in a temporary shell from the checkout.

```sh
fixture=$(mktemp -d)
mkdir -p "$fixture/sessions" "$fixture/archived_sessions"
export CODEX_HOME="$fixture"
export CONTEXT_STUDIO_BACKUP_DIR="$fixture/backups"
export CONTEXT_STUDIO_ALLOW_DIRECT_WRITE=0 CONTEXT_STUDIO_PORT=0
npm test
npm start
```

Use synthetic records from [history tests](../../test/history-and-titles.test.mjs). Stop the server before leaving the fixture. The [server tests](../../test/server.test.mjs) launch both modes on disposable sessions. Follow [security guidance](../../SECURITY.md) for handling reports.
