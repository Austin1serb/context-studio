---
summary: "What the project is, why it exists, its engineering principles, and architectural constraints."
---

# Project Overview

Context Studio is a local editor for stored Codex conversation history. A thread can span files, and several threads can depend on the same records. The editor shows one local segment. Codex assembles the live model input separately.

Do not support features that require overly complex, fragile logic. Narrow the feature to cases the app can handle reliably, or leave it out.

The [macOS app](../../README.md) uses Electron with a React renderer. Browser development runs the same renderer through Vite. Both hosts send validated requests to a Node worker that runs the JavaScript history engine. Keep storage access off the UI thread. Treat session content as private, untrusted input.

Close other Codex clients before saving or restoring live history. Protect original bytes and linked records. Enforce write checks in the backend even when the UI hides an action. Test mutations on disposable histories.
