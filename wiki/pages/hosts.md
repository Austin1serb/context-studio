---
summary: "Launch Electron or its Vite browser preview. Trace requests to the shared history worker and isolate the Codex home."
paths:
  - package.json
  - electron.vite.config.ts
  - src/main/index.ts
  - src/main/validate.ts
  - src/main/history-client.ts
  - src/main/history/worker.ts
  - src/main/history/home.mjs
  - src/main/history/studio.mjs
  - src/preload/
  - src/shared/
  - scripts/dev-browser.ts
  - src/renderer/main.tsx
  - src/renderer/browser.ts
---

# Desktop and browser launch modes

Run npm commands at the repo root. See [setup](../../README.md). Use Node 24.2+ for native TypeScript execution, SQLite and Zstandard support.

## Electron

`npm run dev` runs Electron with Vite. `npm run build` writes the main process, history worker, preload and renderer to `out/`. `npm start` launches that build. Unpackaged launches use [the Dock icon](../../resources/icon.png). The [studio mark](../../src/renderer/studio.svg) supplies the header and favicon.

The [preload](../../src/preload/index.ts) exposes only named [Studio methods](../../src/shared/bridge.ts) on `window.studio`. The [main process](../../src/main/index.ts) checks the sending window, frame, URL and arguments. Test native close and quit handling in Electron.

## Browser development

`npm run dev:browser` starts [Vite](../../scripts/dev-browser.ts) on 127.0.0.1 at port 5174 or the next available port. Only [browser development mode](../../src/renderer/main.tsx) loads the [HTTP adapter](../../src/renderer/browser.ts). It sends the same request objects to Vite via `POST /api/studio` with `X-Context-Studio: 1`. Keep CORS disabled and the listener on loopback. Stop Vite with Ctrl+C. Restart it after changing the worker or middleware.

## History and write access

Both hosts use the [validator](../../src/main/validate.ts), [worker client](../../src/main/history-client.ts) and [history worker](../../src/main/history/worker.ts). The worker resolves paths inside the current sessions directory. Both hosts can save and restore. [Studio checks](../../src/main/history/studio.mjs) look for known running clients on the default macOS home. Close other clients first, especially with custom homes where the process check does not apply. See [write checks](writes/persistence.md).

## Reproduce in isolation

[Home resolution](../../src/main/history/home.mjs) uses `CODEX_HOME` or the user's Codex directory. Use [synthetic records](../../tests/unit/history-and-titles.test.mjs) in a temporary shell or run [disposable Codex conversations](codex-tests.md).

```sh
fixture=$(mktemp -d)
mkdir -p "$fixture/sessions" "$fixture/archived_sessions"
export CODEX_HOME="$fixture"
export CONTEXT_STUDIO_BACKUP_DIR="$fixture/backups"
npm run dev:browser
```
