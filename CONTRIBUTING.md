# Contributing

Protect user data and treat the Codex history format as private and subject to change. Keep session content local.

## Development

1. On macOS with Node.js 24.2.0 or later and npm, run `npm ci` from the repository root.
2. Follow the [isolated profile instructions](README.md#develop-in-a-browser) before testing changes to disk. Use synthetic conversations and a separate backup directory.
3. Run `npm run dev` for Electron or `npm run dev:browser` for live React development. Both can save and restore files.
4. Run `npm run check` before submitting. For changes to history, the preload bridge or browser transport, also run the [disposable Codex scenarios](wiki/pages/codex-tests.md) with `npm run test:codex`.

## Pull requests

- Keep changes focused. Explain any safety implications or new dependencies, especially code that handles session content or opens a network listener.
- Add tests for the relevant behavior, including protected records, paired deletions, active turns, shared history, backup integrity and stale writes.
- Keep history access and validation in the backend. Do not bypass checks to make a write succeed.
- Verify UI changes in both system themes and check native window behavior in Electron. Follow the [Geist guide](.agents/skills/geist/SKILL.md).
- Document the platforms tested. Do not commit session data, backups, databases, credentials, private paths or personal identifiers.
- Do not list tools, automated systems or fabricated identities as authors or contributors.

## Reporting bugs

Include macOS, Node.js and Codex versions, reproduction steps with synthetic data and sanitized error codes. Remove identifiers, usernames, paths, prompts, tool output and credentials. Report vulnerabilities privately using [SECURITY.md](SECURITY.md).
