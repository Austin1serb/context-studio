# Security policy

Context Studio reads and modifies local Codex history. Sensitive areas include Electron IPC, the development-only Vite bridge, session path and symlink checks, backup confidentiality, concurrent writes and transcript integrity.

## Reporting a vulnerability

Use the repository host’s private security advisory feature when available. Otherwise, ask the maintainers for a private contact channel without including sensitive details.

Provide a minimal reproduction with synthetic data, affected versions, impact and any proposed mitigation. Never post an exploit, real session file, backup, database, access token, subscription URL or unredacted log in a public issue. Remove usernames, absolute paths, identifiers, prompts, private code, credentials and proxy settings.

## Operational guidance

- Keep the Vite preview on loopback. It can write to the same files as Electron. Never expose it through a proxy, a tunnel or port forwarding.
- Finish active turns and close all clients using the target history before saving or restoring. A custom `CODEX_HOME` can be shared with clients the worker cannot detect.
- Restrict access to session files and backups to the local user. Keep an independent backup before testing a new version. Codex can change its storage format without notice.
- Treat every path, message and tool result as untrusted input. Keep context isolation and sandboxing enabled, Node integration disabled, and the preload API limited to named operations.
- Validate senders and request arguments in the backend. Keep filesystem access in the history worker and preserve active-turn, shared-history and conflict checks across both transports.
