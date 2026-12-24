# Context Studio

Start with [wiki/AGENTS.md](wiki/AGENTS.md) for project context and maintenance rules.

For any desktop UI work, follow the project [Geist skill](.agents/skills/geist/SKILL.md). Use the shared renderer components and check changes in both themes in the development-only **Design system** playground.

Run npm commands from the repository root. Electron and the Vite browser preview share one React renderer and one history worker. Keep browser transport development-only. Iterate in the browser, run lint, type checks and tests during the batch, and defer Electron builds and packaging until the changes are settled. For changes to the bridge or storage, run the browser checks during development and include the Electron checks in the final build pass.
