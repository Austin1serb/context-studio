# Context Studio for macOS

[简体中文](README.zh-CN.md) · **English**

Context Studio is a local Electron app for reviewing and editing saved Codex conversations. Inspect the current context, trim a long tool result, and restore an earlier version from Settings.

**Before saving or restoring live history, finish active turns and quit ChatGPT, Codex, CLI sessions and IDE integrations using that history.** The app checks for known clients on the default macOS profile. It cannot detect every client. Keep an independent backup, especially after a Codex update.

## Run from source

Install Node.js 24.2.0 or later and npm. Run all commands from the repository root.

```sh
npm ci
npm run dev
```

The first launch downloads the Electron runtime and opens the app with live updates. To run the compiled app, use `npm run build` followed by `npm start`. Build output goes to `out/`.

### Develop in a browser

Run `npm run dev:browser` and open the address Vite prints, usually [127.0.0.1:5174](http://127.0.0.1:5174/). This serves the same React editor with live updates. Ctrl+C stops the preview. Use Electron to check the preload bridge, native dialogs and quit behavior.

**The browser preview can write to disk.** Both launch modes use `CODEX_HOME` (default `~/.codex`) and the same history checks. For an isolated development session, start with a temporary profile.

```sh
export CODEX_HOME="$(mktemp -d)"
export CONTEXT_STUDIO_BACKUP_DIR="$CODEX_HOME/backups"
mkdir -p "$CODEX_HOME/sessions" "$CODEX_HOME/archived_sessions"
npm run dev:browser
```

The temporary profile starts empty. Use only synthetic conversations there. Keep the preview on loopback and do not forward its port.

## Edit a conversation

1. Press ⌘K to find a thread. Select a thread to reveal its subagent toggle. Hover over a thread or focus it with the keyboard to replace the timestamp with the info button. Use it to copy identifiers and the session path without switching threads.
2. Search the context or filter by **Messages** or **Tool outputs**. Expand an entry to inspect it. Editing a matched text result preserves its tool call. Deleting the result also removes the paired call.
3. Press ⌘S to save. Drafts stay in memory until saved. Shared records, system and developer instructions, and structural fields are protected. The worker checks for active turns, stale files and conflicting changes.
4. Open **Settings** with ⌘, to make a manual backup or restore a version. Each save and restore preserves the previous version. Backups default to `$CODEX_HOME/context-studio/backups`. For indexed conversations, restoration also requires the corresponding transcript snapshot. Older file-only backups may lack it. To remove one version, click its trash icon in **Version history** and confirm. This permanently deletes that backup and its transcript snapshot, leaving the current conversation intact.

The editor lists up to 250 local, uncompressed JSONL sessions. It shows active entries from the selected segment, including compacted content and read-only entries. Earlier context may live in another thread. Archived and compressed sessions can still protect shared entries from modification.

Token counts are estimates. **Full history** includes inactive entries. Codex constructs each model request separately and may add instructions, tools or other context. The storage format can change between Codex releases.

## Project layout

| Path | Responsibility |
| --- | --- |
| [src/main](src/main/) | Electron window, sender checks and request validation |
| [src/main/history](src/main/history/) | Node worker, session discovery, JSONL edits, transcript sync and backups |
| [src/preload](src/preload/) | Named methods exposed to the sandboxed renderer through `window.studio` |
| [src/renderer](src/renderer/) | React editor, components and local Geist styles |
| [src/shared](src/shared/) | Studio methods and request and response types |
| [scripts/dev-browser.ts](scripts/dev-browser.ts) | Development-only Vite bridge to the history worker |
| [tests](tests/) | Unit, integration and desktop UI checks |

Electron sends requests through IPC. Browser development sends them to `POST /api/studio` on the Vite server. Both use the same history worker. The desktop app runs without an HTTP API.

Choose **System**, **Light** or **Dark** under **Settings → Appearance**. The browser preview and Electron remember their own preferences.

In development, open the book icon beside Settings to inspect **Design system** examples, including toasts and transitions. The [Geist guide](.agents/skills/geist/SKILL.md) covers shared controls, themes and visual checks.

## Verification

| Command | Coverage |
| --- | --- |
| `npm test` | Unit tests and browser bridge |
| `npm run test:desktop` | Type checks, production build and isolated Electron UI tests |
| `npm run check` | Biome, `npm test` and desktop checks |
| `npm run test:codex` | Disposable conversations through both the browser bridge and Electron preload |

The [Codex scenarios](wiki/pages/codex-tests.md) require the CLI bundled with ChatGPT for Mac. They use a local mock model and need no credentials. Run one host with `npm run test:codex:browser` or `npm run test:codex:electron`.

See [Contributing](CONTRIBUTING.md) and [Security](SECURITY.md). Never share real session files, backups or unredacted logs.

Based on [WenhaoHe02/context-studio](https://github.com/WenhaoHe02/context-studio). [MIT](LICENSE) © 2026 [Wenhao He](https://github.com/WenhaoHe02).
