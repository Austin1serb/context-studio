---
summary: "What the project is, why it exists, its engineering principles, and architectural constraints."
---

# Project Overview

Context Studio is a local editor for stored Codex conversation history. A thread can span files, and several threads can depend on the same records. The editor shows one local segment. Codex assembles the live model input separately.

A vanilla JavaScript editor talks to one local Node.js server. Preview is the default. Saving and restoring require offline editing with Codex closed. Keep data on loopback and treat session content as private, untrusted input.

Protect original bytes and linked records. Enforce write checks in the backend even when the UI hides an action. Test mutations on disposable histories. The project runs without runtime npm dependencies.
