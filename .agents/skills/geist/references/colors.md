# Geist colors

Use **Design system → Colors** to inspect the active palette. Click a swatch to copy a reusable expression such as `var(--tool)`. Right-click or press Shift + Enter for the raw value in the current theme and gamut. Prefer the expression in app code so it follows appearance changes.

## Choosing a color

Start with a semantic role from [foundations.css](../../../../src/renderer/ui/foundations.css). Use `--surface` (background-100) behind content and `--canvas` (background-200) for the surrounding workspace. Use `--fg` for the primary label and `--muted` for supporting detail. Keep the same roles at every window width.

The [Geist color reference](https://vercel.com/geist/colors) assigns a purpose to each step. Use the same step in light and dark.

| Steps | Use | Example |
| --- | --- | --- |
| 100, 200, 300 | Soft component fills, increasing from rest to hover to pressed | A row starting on the surface can use 100 on hover and 200 on selection. |
| 400, 500, 600 | Increasing edge emphasis | Use 400 for a standard edge, 500 for hover and 600 for an active field. |
| 700, 800 | Strong fills | Use 700 for a status dot or meter and 800 for a stronger state. Check the foreground on filled controls. |
| 900, 1000 | Foreground hierarchy | Use 900 for secondary icons and labels and 1000 for primary content. |

Use opaque gray for standard edges and text. Choose gray-alpha where the underlying color should show through. Draw shared edges once. For grouped rows use one material around the list and `--divider` between children. See [dashboard measurements](foundations.md#dashboard-surfaces) for the shell and list distinction.

## Context Studio roles

In [Vercel Deployments](https://vercel.com/dashboard), Chrome showed gray-1000 labels, gray-900 metadata, a 10px state dot and a mix of neutral and colored badges in both themes (2026-12-24). The following mapping is a Context Studio adaptation.

In entry lists, identify roles by glyph and name. Use an unfilled `--muted` glyph at rest, including for assistant messages. On hover, keyboard focus or expansion, change **only the glyph** to the role’s 900 foreground or `--fg` for neutral roles. Keep labels at `--fg` and token counts at `--muted`. One neutral hover fill covers the header. Reserve persistent color for state, using a labeled [Badge](../../../../src/renderer/ui/controls.tsx) with a typed tone. Colored badges pair 900 with 200. Status dots use 700.

| Role | Tone | Meaning |
| --- | --- | --- |
| `--accent` | blue | Active user glyph and Edited badge |
| `--tool` | teal | Active tool glyph |
| `--reasoning` | purple | Active reasoning glyph |
| `--summary` | pink | Active compaction summary glyph |
| `--success` | green | Token savings and successful validation |
| `--warning` | amber | Shared locks, unsaved changes and token increases |
| `--danger` | red | Errors and pending deletions. Use `--danger-bg` for destructive hover. |

Use the shared focus ring or focus border for keyboard emphasis. In **Controls → Entry rows**, compare closed, hovered, focused and expanded examples with the editor. The Tailwind text utilities include `text-tool`, `text-reasoning` and `text-summary`.

## Source and verification

On 2026-12-24 we read computed CSS custom properties on the [official Colors page](https://vercel.com/geist/colors) with light and dark preferences and separate sRGB and P3 gamut emulation. [tokens.css](../../../../src/renderer/ui/tokens.css) defines two backgrounds and nine ten-step scales. The seven chromatic families have OKLCH overrides inside `(color-gamut: p3)`. The query tests color capability independently of layout. Neutral scales and backgrounds are shared across gamuts.

When refreshing, compare all 92 properties per theme and gamut against the reference. Inspect the active raw value with `getComputedStyle(document.body).getPropertyValue("--ds-teal-900")`. Check **Controls → Status** and a synthetic editor thread in both themes. Verify selected, edited, read-only and destructive states. Restore the original appearance after testing.
