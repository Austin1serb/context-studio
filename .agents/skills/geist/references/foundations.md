# Geist foundations

The CSS files under [renderer/ui](../../../../src/renderer/ui/) hold the implementation. This note distinguishes observed values from local design decisions.

## Evidence

On 2026-12-23 we inspected the public Geist component examples in Chrome at 1500 × 1000 with separate light and dark color preferences. The baseline is the [Geist product system](https://vercel.com/geist/introduction). To refresh it, select the actual example control, inspect its computed styles and its label or icon, then repeat with keyboard focus, hover and the other theme. Read inherited tokens on the root with `getComputedStyle(document.documentElement).getPropertyValue("--ds-gray-900")`. Record any new local assumptions here.

### Observed values

- The [color guide](colors.md) covers all ten Geist scales, their semantic mappings and how to verify both gamuts. [Materials](https://vercel.com/geist/materials) supplies the shadow stacks. Preserve theme-specific focus and shadow variables.
- [Typography](https://vercel.com/geist/typography) supplies the size, weight, leading and tracking combinations in `typography.css`. For example, `text-heading-20` uses 600 weight, 20px/26px and −0.02em. `text-copy-14` uses 400 weight and 14px/20px. `text-label-12-mono` uses 12px/16px. Use the defined heading, button, label and copy classes as units.
- [Geist Sans and Mono](https://github.com/vercel/geist-font) ship locally as variable WOFF2 files from [geist 1.10.0](https://www.npmjs.com/package/geist/v/1.10.0), with their license in `ui/fonts`. Keep Mono for paths, identifiers, tool output and measurements.
- Use `material-base`, `material-small` and `material-tooltip` at 6px radius. Medium, large, menu and modal use 12px. Fullscreen uses 16px. Each class applies the corresponding observed stack of shadows. Use a flat surface and divider for adjacent panels.

### Dashboard surfaces

On 2026-12-24 we inspected computed styles on the [Vercel team dashboard](https://vercel.com/dashboard) in list view, at 1542 × 842 in Chrome with light and dark color preferences. The header, navigation and page share background-200. Inputs and the project list use background-100. Shell borders measured #ebebeb / #1f1f1f. Inside the list, the separators measured 8% black / 14% white. The enclosing shadow matches `--ds-shadow-border-small`.

### Context Studio mappings

| Semantic role | Observed Geist source | Local use |
| --- | --- | --- |
| `--canvas`, `--surface` | background-200, background-100 | Shell and workspace, then fields, lists and dialogs |
| `--fg`, `--muted` | gray-1000, gray-900 | Primary and secondary text |
| `--shell-border`, `--divider`, `--border` | gray-200, gray-alpha-400, gray-400 | Shell edges, surface separators, solid outlines |
| `--hover`, `--selected` | gray-100, gray-200 | Row hover and selected thread |
| `--accent`, `--success`, `--warning`, `--danger` | blue, green, amber, red at 900 | Informational, ready, caution and error text |
| `--tool`, `--reasoning`, `--summary` | teal, purple, pink at 900 | Tool activity, reasoning and compaction icons |

### Tailwind and the cascade

[styles.css](../../../../src/renderer/styles.css) declares `theme`, `base`, `components`, then `utilities`. Both Vite hosts use Tailwind v4. We import theme and utilities only. The renderer supplies its own reset, Geist type, materials and focus rules in `base`. Keep component styles in the `components` layer. The lazy playground declares that layer in its own stylesheet. Unlayered styles would override normal utilities.

[foundations.css](../../../../src/renderer/ui/foundations.css) replaces Tailwind’s default color palette with semantic aliases in `@theme inline`. The same classes resolve in both themes. Use `border-shell-border` for the shell, `border-divider` for internal edges, `border-line` for solid outlines, and `rounded-control` or `rounded-panel` for standard radii. Keep complete Geist typography and material classes in their dedicated stylesheets.

The spacing unit is 4px. Use `gap-1` or `gap-2` inside compact groups, 12–16px inside rows and 20–32px around sections. These recommendations and the default body style of 14px/20px are local decisions. The pressed scale and overlay opacity are local approximations.

Use native CSS nesting for related rules such as `&:focus-visible`, `&[aria-expanded="true"]` and container queries. For example, keep the disclosure trigger’s default padding and the editor’s denser override in component CSS. A padding utility on the shared trigger would take priority over both.
