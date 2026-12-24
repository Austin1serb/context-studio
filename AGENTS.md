# Context Studio

Start with [wiki/AGENTS.md](wiki/AGENTS.md) for project context and maintenance rules.

For any desktop UI work, follow the project [Geist skill](.agents/skills/geist/SKILL.md). Use the shared renderer components and check changes in both themes in the development-only **Design system** playground.

Run npm commands from the repository root. Electron and the Vite browser preview share one React renderer and one history worker. Keep browser transport development-only and run both hosts’ checks after changing the bridge or storage.
