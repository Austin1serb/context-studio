# context-studio Wiki

Project knowledge for coding agents. Usage Steps:

1. Read [Project Overview](./pages/project-overview.md).
2. Read `index.md`.
3. Follow only branches relevant to current task.
4. Open smallest useful set of pages.
5. Verify drift-prone facts against repository evidence.

Use `raw/index.md` only when supporting evidence is needed. Raw source bodies are preserved evidence, not maintained synthesis.
Read `decision-log.md` only when historical reasoning or why the project took its current direction matters.

## Owner Corrections

When the owner explicitly corrects or rejects an agent's coding style, engineering principles, architecture, or implementation approach, append a concise, dated entry to [owner corrections](raw/owner-corrections.md). Record the correction and context needed to apply it; do not infer broader rules. Preserve earlier entries and consult relevant corrections before similar work.

Routable pages use:

`<descriptive-filename-slug>.md`:
```
---
summary: "Concise description of this page."
paths:
  - src/related-files/
  - src/related-file.ts
---

[content]
```

Before editing any wiki content or structure, read [maintenance.md](maintenance.md).
