---
summary: "Trace standalone preview, offline edit mode, the embedded MCP widget and its external browser window. Diagnose missing titles, disabled saves or a stalled browser request."
paths:
  - Context Studio.command
  - server.mjs
  - mcp/server.mjs
  - public/app.js
  - lib/home.mjs
  - .mcp.json
---

# Hosts and local operation

Two browser windows can look identical while using different write protocols. Start at `api` and `startStudio` in [app.js](../../public/app.js).

| Entry point | Transport and write behavior |
| --- | --- |
| [Mac launcher](../../Context%20Studio.command) | Starts [server.mjs](../../server.mjs) on a free loopback port. Return enables preview including manual backups. Only `EDIT` sets the direct write override. Close every Codex client first. |
| Embedded Codex widget | [.mcp.json](../../.mcp.json) starts [mcp/server.mjs](../../mcp/server.mjs) over stdio. The injected bridge maps API paths to app tools. Save and restore use the [controller workflow](writes/controller.md). |
| Browser opened by the widget | A token in the loopback URL routes requests to `browserApi` in that same MCP process. It queues prompts for the embedded widget to forward and acknowledge. Keep the widget open. Treat the URL as private. |

For a new action, check standalone `handleApi`, widget `bridgeScript`, external `browserApi`, tool schemas and `callTool`. Keep session payloads on app-only tools. Some hosts drop result metadata, so `appToolResult` also returns structured content.

Standalone checks Host, supplied Origin and JSON POST content type. Its path check accepts regular JSONL files, while MCP restricts resolved paths to session roots. Keep both servers on loopback.

## Reproduce in isolation

[Home resolution](../../lib/home.mjs) uses `CODEX_HOME` or the user's Codex directory. Use Node 24 for built-in SQLite and Zstandard support. Missing SQLite can silently change [sidebar titles](history/discovery.md). Missing decompression can block shared history checks.

Run from the checkout with a fresh directory, including for the MCP test that lists sessions.

```sh
fixture=$(mktemp -d)
mkdir -p "$fixture/sessions" "$fixture/archived_sessions"
export CODEX_HOME="$fixture" PLUGIN_DATA="$fixture/plugin"
export CONTEXT_STUDIO_BACKUP_DIR="$fixture/backups"
export CONTEXT_STUDIO_ALLOW_DIRECT_WRITE=0 CONTEXT_STUDIO_PORT=0
npm test
npm start
```

Use synthetic records from [history tests](../../test/history-and-titles.test.mjs). Stop the server before leaving the fixture. See [contributing](../../CONTRIBUTING.md) for plugin validation and [security](../../SECURITY.md) for handling reports.
