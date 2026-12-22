---
summary: "What the project is, why it exists, its engineering principles, and architectural constraints."
---

# Project Overview

Context Studio is a local editor for stored Codex conversation history. A thread can span files, and several threads can depend on the same records. The editor shows one local segment. Codex assembles the live model input separately.

The standalone browser and Codex plugin share one vanilla JavaScript editor and Node.js history engine. Each host has its own write protocol. Keep data on loopback and treat session content as private, untrusted input.

Protect original bytes and linked records. Enforce write checks in the backend even when the UI hides an action. Test mutations on disposable histories. The project runs without runtime npm dependencies.
