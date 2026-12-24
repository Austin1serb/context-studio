---
name: geist
description: Build, review and verify Context Studio's Electron UI using the project’s Vercel Geist tokens, typography, components, materials and responsive shell. Use for renderer, playground, theme, layout and accessibility changes.
---

# Context Studio UI

Work in [src/renderer](../../../src/renderer/). Match the Vercel dashboard’s density and hierarchy. Keep color for meaning.

1. Read [foundations](references/foundations.md) and [components](references/components.md). Use live dashboard measurements for layout and public Geist examples for control states. For missing values, inspect both themes and record the URL, property and method. Label local adaptations.
2. Keep the shell on `--canvas`. Place related rows in one `material-small ui-list` with thin dividers. Use 14px medium labels for navigation and actions, muted text for metadata and larger headings for page titles.
3. Compose [shared controls](../../../src/renderer/ui/controls.ts) first. Give recurring patterns a typed primitive, native semantics and a [playground](../../../src/renderer/playground/playground.tsx) example. Use [useToast](../../../src/renderer/ui/toast.tsx) for feedback.
4. Reuse semantic colors, Geist type, materials, icon sizes and motion from [ui/](../../../src/renderer/ui/). Keep theme differences in the foundations. Avoid page-specific palettes, custom shadows, private Vercel packages and remote assets.
5. Keep drafts, polling and close protection in [useStudio](../../../src/renderer/use-studio.ts). Preserve drafts through navigation and resizing. Keep file access and write checks behind the bridge.

## Components and filenames

- Use kebab-case for files and folders. [Biome](../../../biome.json) enforces `useFilenamingConvention` on source files. Keep component names in PascalCase and hook names in camelCase, e.g. `EntryCard` in `entry-card.tsx` and `useEntryExpansion` in `use-entry-expansion.ts`.
- Keep [app.tsx](../../../src/renderer/app.tsx) focused on composition. Put navigation and appearance in `shell/`, thread browsing and conversation info in `sidebar/`, the timeline and drafts UI in `editor/`, and backup controls in `settings/`. Keep feature-specific styles and helpers next to their components.
- Give independent behavior or repeated markup a focused component. Keep small private helpers with their caller. Use hooks for stateful behavior and plain functions for data transformations such as [thread grouping](../../../src/renderer/sidebar/group-threads.ts).
- Put reusable controls in `ui/`. Import peer primitives directly within that folder and expose shared controls through `ui/controls.ts`. Keep tab examples and their CSS in the lazy development-only `playground/` feature.

## Tailwind and native CSS

- Use [cn and tw](../../../src/utils.ts) for class composition. Keep static JSX classes inline. Combine base classes, conditional classes and caller overrides with `cn`, passing `className` last. Wrap class strings defined outside JSX in `tw("...")` so Biome sorts them.
- Start with Tailwind v4 utilities in JSX for layout, spacing, sizing, overflow and simple states. Combine them with the Geist classes, e.g. `className="text-label-13-mono ml-auto whitespace-nowrap text-muted"`. Keep complete class names visible to Tailwind in conditionals. Extract repeated groups into shared React components.
- Use [semantic aliases](../../../src/renderer/ui/foundations.css) such as `bg-canvas`, `bg-surface`, `text-fg`, `border-divider` and `hover:bg-hover`. Keep the measured type and material classes intact. Avoid raw palette utilities and per-component dark mode overrides.
- For interdependent states, pseudo-elements, animation and complex responsive rules, use native nesting in the component stylesheet. Keep selectors shallow, e.g. `&:focus-visible` or `&[aria-expanded="true"]`. Keep a property's default and its overrides together. [Layer order](../../../src/renderer/styles.css) gives utilities precedence over component rules.
- Import feature CSS with `layer(components)` in `styles.css`. Put Tailwind `@utility` definitions at the top level there. Reuse `transition-fade` for opacity changes that follow the Geist control timing and reduced motion preference.
- Scope feature overrides to their container. Keep shared styles in `ui/` independent of page names. For example, use `<Modal fullscreen>` for a full-screen panel and `ui-chevron` on the direct child of an expandable button.

Use **Design system → Colors** to inspect and copy semantic variables. Follow the [color guide](references/colors.md) for shade selection. Keep entry glyphs neutral at rest and distinguish states with labeled badges. Check **Controls → Entry rows** in both themes.

Use **Design system → Icons** to preview and copy an exact `@nebutra/icons` export, or search [icon names](references/icons.txt) by keyword. The gallery reads the installed exports. Refresh the text list when upgrading the package.

## Verification

Use the running Vite preview or start `npm run dev:browser` at the repo root. Restart after worker or server changes. Open the **Design system** book beside Settings. Check both themes with the header switcher, then restore the original preference. Verify focus, disabled and error states, keyboard use, truncation and scrolling. Test the editor on disposable data at 768px (drawer), 1120px (header with edits) and 1440px (full layout).

For styling refactors, compare the same states before and after in light and dark. Use the same fixture, viewport, fonts and motion preference. Check the drawer and compact header as well as full desktop width.

Run `npm run lint`, `npm run typecheck` and `npm test`. Defer `npm run check` until the owner requests the Electron rebuild. It builds and runs desktop checks. Use [disposable Codex scenarios](../../../wiki/pages/codex-tests.md) for persistence, IPC or replay changes. Keep private conversations out of fixtures and screenshots.
