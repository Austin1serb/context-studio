# Components and shell

## Measured examples

Consult [Button](https://vercel.com/geist/button), [Input](https://vercel.com/geist/input), [Search Input](https://vercel.com/geist/search-input) and [Select](https://vercel.com/geist/select) before adding variants. The shared sizes use the following CSS pixel values.

| Size | Height | Radius | Type size | Text button inset |
| --- | ---: | ---: | ---: | ---: |
| small | 32 | 6 | 14 | 12 |
| medium | 36 | 6 | 14 | 16 |
| large | 40 | 8 | 16 | 20 |

The button inset combines observed outer padding of 6, 10 or 14px with the example's 6px inner label padding. Local icons use an 8px gap. Text buttons use weight 500 and inputs use 400. The standard input has 12px horizontal padding and a single-pixel gray-alpha-400 shadow.

- **Primary** uses gray-1000 with background-100 text. The example's hover rules use 22% lightness in light mode and 80% in dark. **Secondary** uses background-100 with a gray-400 outline, then gray-100 or gray-200 on hover. **Tertiary** starts transparent. **Danger** uses red-800 with measured hover fills of `#ae292f` and `#ff6166`.
- The examples use a 150ms ease-in-out transition and the Geist focus ring or field focus border. Respect reduced motion. Verify hover, focus-visible, pressed and disabled states in the playground.
- [Badge](https://vercel.com/geist/badge) has a 24px default height, 12px horizontal padding and a 12px medium label. Pair [Status Dot](https://vercel.com/geist/status-dot) with text. Never rely on hue alone.
- [Tabs](https://vercel.com/geist/tabs) provided the 50px row and 14px regular labels. The [navigation demo](https://github.com/vercel-labs/vercel-nav-demo) uses a 48px row and a 2px active underline. We used the current Geist row height with that underline.

## Local composition and behavior

Import primitives from [ui/controls.tsx](../../../../packages/electron/src/renderer/ui/controls.tsx). Use the default secondary Button for supporting actions, primary for the main action and IconButton with a descriptive label for compact tools. Import named icons from `@nebutra/icons`. It is a third-party icon set. Use native input, select, [checkbox](https://vercel.com/geist/checkbox) and button semantics. Preserve disabled behavior and give every field an accessible name.

Use [Modal](https://vercel.com/geist/modal) with a visible heading, a matching headingId and an explicit cancel action. The native dialog manages modality. The shared wrapper handles Escape and restores focus. Follow the [Web Interface Guidelines](https://vercel.com/design/guidelines) for keyboard reachability, visible focus, reduced motion, truncation and feedback. Use the [empty state](https://vercel.com/geist/empty-state) pattern for an explanatory title and one useful action.

These layout dimensions and behaviors are specific to Context Studio.

- A 64px toolbar shows identity, editing mode and document actions. Read system appearance on first launch and persist the user's choice. Keep offline write access explicit.
- Threads uses a 284px rail, reduced to 256px at 1230px. Group [rows](https://vercel.com/geist/entity) by recency. Preserve subagent disclosure, search by title, path or ID, and ⌘K access.
- Use the center for the document header, source selector, filters, scrollable entries and [pagination](https://vercel.com/geist/pagination). Source and filter buttons expose pressed state. The playground uses tablist semantics with arrow, Home and End keys. Respect editor container breakpoints at 730px and 550px independently of window width.
- The 304px inspector holds usage, cache impact and backups. It becomes a drawer at 1140px. Threads becomes a drawer at 820px. Keep overflow local, allow long paths to truncate, retain access to full values and keep close controls visible.
