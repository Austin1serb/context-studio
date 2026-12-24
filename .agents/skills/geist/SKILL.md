---
name: geist
description: Build, review and verify Context Studio's Electron UI using the project’s Vercel Geist tokens, typography, components, materials and responsive shell. Use for renderer, playground, theme, layout and accessibility changes.
---

# Context Studio UI

Work in [src/renderer](../../../src/renderer/). Keep the product UI compact, with neutral surfaces, thin boundaries, clear type hierarchy and color reserved for meaning.

1. Read [foundations and evidence](references/foundations.md) for visual values and [components and shell](references/components.md) for behavior. A measured value takes precedence over a local approximation.
2. Check [ui/controls.tsx](../../../src/renderer/ui/controls.tsx) and the existing feature components. Compose existing primitives first. When a pattern recurs, add a typed primitive with native semantics, styles in `ui/` and a live example in `ui/Playground.tsx`. Use [useToast](../../../src/renderer/ui/Toast.tsx) for feedback.
3. Use semantic custom properties, Geist type utilities and the material classes. Keep theme differences in the foundations. Use the shared icon sizes and motion tokens in `ui/foundations.css` and the live Controls and Transitions examples. Use the existing Tailwind v4 mappings for layout and semantic utilities where useful. Avoid hardcoded per-screen colors, arbitrary shadows and network-loaded assets.
4. For a missing specification, inspect the relevant official example in both themes. Record the URL, property and evidence type in the references. Mark adaptations explicitly. Keep styling independent of private Vercel packages and server frameworks.
5. Keep edits, polling and close protection in `useStudio`. View changes, dialogs and window resizing must preserve drafts. Keep filesystem access and write authorization behind the existing preload bridge.

## Verification

From the repository root, use `npm run dev:browser` for live browser iteration. Restart Vite when the worker or server changes. In development, open the **Design system** book icon beside Settings. Use Settings → Appearance for System, Light and Dark. System follows live OS changes. Check the relevant controls in light and dark, then check the real editor with disposable data. Inspect focus, disabled and error states, long labels, scrolling and keyboard interactions. Exercise the Threads drawer at 768px and the full layout at 1440px.

Run `npm run lint`, `npm run typecheck` and `npm test` as you iterate. Defer the Electron build and packaging until the batch is settled. At that point, `npm run check` includes a build and isolated desktop checks. Use [the Codex scenarios](../../../wiki/pages/codex-tests.md) when changes affect persistence, IPC or replay. Never use private conversation contents in fixtures or screenshots.
