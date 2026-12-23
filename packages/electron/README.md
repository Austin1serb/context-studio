# Context Studio for macOS

The Electron edition lives here while the root browser app remains available for comparison. Use Node 24 and npm on macOS. From the repository root, run the following commands.

```sh
cd packages/electron
npm ci
npm run dev
```

The first launch downloads the Electron runtime. For a standalone window without the Vite development server, run `npm run build` and then `npm start`. The build writes to `out/`.

## Develop in a browser

From `packages/electron`, run `npm run dev:browser` and open the local URL Vite prints (usually [127.0.0.1:5174](http://127.0.0.1:5174/)). React and CSS changes update live. Ctrl+C stops both Vite and its local API worker.

This uses the same React renderer as Electron. The [browser adapter](src/renderer/browser.ts) calls the existing HTTP API through Vite. No separate server command is needed. The original browser UI remains available via `npm start` at the repository root.

The server uses your local Codex home and starts in preview by default. You can inspect threads and edit drafts. The HTTP server fixes write access at launch, so the in-app offline switch is disabled in the browser. Use an isolated `CODEX_HOME` for testing changes to disk. Use `npm run dev` to check Electron-specific behavior such as native dialogs, quit handling and the preload bridge.

## Using the editor

Each launch starts in preview. You can inspect threads, draft edits and create manual backups. To save or restore, quit ChatGPT and every other Codex client, select **Enable offline editing**, and type `EDIT`. This is your confirmation that the clients are closed. Keep them closed until you quit Context Studio. Never edit the same thread in both editors at once.

The worker uses the same `CODEX_HOME` (default `~/.codex`) and backup directory as the browser. For development with synthetic files, set `CODEX_HOME` and `CONTEXT_STUDIO_BACKUP_DIR` before launch. The browser's direct write flag cannot enable desktop writes.

## Design system

Open **Design system** at the bottom of the Threads sidebar to try the controls, typography, colors and materials in either theme. Use the panel toggle to open Threads in a narrow window. Press ⌘K to search threads. Escape closes the top dialog.

The [project Geist skill](../../.agents/skills/geist/SKILL.md) documents the measured values, local adaptations and verification steps. Shared components and local font files live in [renderer/ui](src/renderer/ui/).

## How requests work

1. React in `src/renderer/` owns draft edits and view state. It calls named methods such as `window.studio.open({ path })` from `src/preload/`.
2. `src/main/index.ts` owns the window. It checks the sending window, frame, URL and request arguments before forwarding a job.
3. The Node worker in `src/main/history.ts` runs the repository's JavaScript engine from `../../lib/`. It serializes reads and writes, checks offline permission, and returns the result to React. There is no desktop HTTP API.

## Verification

Run these in `packages/electron/`. The desktop checks create isolated profiles and disposable conversations.

- `npm run check` runs Biome, strict TypeScript checks, a build and a desktop UI test. It covers SQLite discovery, filters, draft protection, offline save and restore, and a new compressed dependency appearing during editing.
- `npm run test:codex` builds the app and exercises the real preload bridge against the Codex CLI bundled with ChatGPT for Mac. It uses a local mock model. No credentials are needed.
- `npm --prefix ../.. run test:codex` runs the same scenarios through the browser HTTP API. See [the integration test guide](../../wiki/pages/codex-tests.md).
- `npm run format` applies Biome formatting. Use `npm run lint` and `npm run typecheck` for individual checks.

Keep the existing JavaScript history engine through the full redesign. Its incremental TypeScript conversion and distribution packaging remain separate follow-up work.
