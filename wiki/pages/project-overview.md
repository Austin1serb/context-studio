---
summary: "What the project is, why it exists, its engineering principles, and architectural constraints."
---

# Project Overview

Context Studio is a local editor for stored Codex conversation history. A thread can span files, and several threads can depend on the same records. The editor shows one local segment. Codex assembles the live model input separately.

The [macOS app](../../packages/electron/README.md) uses React and a Node worker inside Electron. The browser editor and its local Node.js server remain the reference for parity checks. Both use the JavaScript engine in `lib/`. The React editor starts ready to edit. Close Codex before saving or restoring live history. Keep data local and treat session content as private, untrusted input.

Protect original bytes and linked records. Enforce write checks in the backend even when the UI hides an action. Test mutations on disposable histories. Keep desktop dependencies in `packages/electron/` so the browser still runs without runtime npm dependencies.
