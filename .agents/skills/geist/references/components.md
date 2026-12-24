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
- In the [Button](https://vercel.com/geist/button) Upload examples, prefix and suffix SVGs measured 14px on the medium text button. Icon-only controls used 16px SVGs across the 24px, 32px, 36px and 40px heights. Context Studio uses `--icon-inline` (14px) for text buttons and small `IconButton` controls, including the default size. Medium and large icon buttons use `--icon-control` (16px). Badge icons use `--icon-small` (12px). The clickable area is independent of the glyph size.
- Context Studio uses 70% opacity for disabled `IconButton` controls. Verify the glyph sizes in **Controls → Icon sizes**.
- The examples use the Geist focus ring or field focus border. Respect reduced motion. Verify hover, focus-visible, pressed and disabled states in the playground.
- [Badge](https://vercel.com/geist/badge) has a 24px default height, 12px horizontal padding and a 12px medium label. Pair [Status Dot](https://vercel.com/geist/status-dot) with text. Never rely on hue alone.
- [Tabs](https://vercel.com/geist/tabs) provided the 50px row and 14px regular labels. The [navigation demo](https://github.com/vercel-labs/vercel-nav-demo) uses a 48px row and a 2px active underline. We used the current Geist row height with that underline.

## Dashboard layout

Computed styles from the [team dashboard](https://vercel.com/dashboard) in list view, Chrome, both themes, 2026-12-24. The values below are CSS pixels.

| Element | Measured | Context Studio use |
| --- | --- | --- |
| Header | 56 high, 14/20 medium labels, 8 gap beside the mark | Brand, usage summary and document actions |
| Navigation | 8 outer inset, 36 rows, 1 gap, 6 radius, 14/20 medium with −0.02em tracking | Muted thread names, foreground on selection, gray-200 selected fill |
| Search | 36 high, 6 radius, 12 text inset beside the glyph, 20 high shortcut with 4 radius | Use the default SearchInput in both columns |
| View switcher | 36 high, 4 padding, 28 high active segment with 4 radius and gray-100 fill | SegmentedControl adapts this icon control to text with 12 horizontal padding. Use native radios for mutually exclusive filters. |
| Compact badge | 20 high, 8 horizontal padding, 11 medium with 0.2 tracking | Small Badge for counts, locks and edited state |
| List | 24 workspace gutter, 6 radius, 16 row inset, one translucent pixel between rows | Combine `material-small` and `ui-list`. Wrap each disclosure and its body in a single child. |

## Local composition and behavior

Import primitives from [ui/controls.ts](../../../../src/renderer/ui/controls.ts). Use the default secondary Button for supporting actions, primary for the main action and IconButton with a descriptive label for compact tools. Import named icons from `@nebutra/icons`. It is a third-party icon set. The development-only [Icons tab](../../../../src/renderer/playground/icons.tsx) previews each export at 24px and copies its name. This larger preview size is local to the gallery. Use native input, select, [checkbox](https://vercel.com/geist/checkbox) and button semantics. Preserve disabled behavior and give every field an accessible name.

Use [Modal](https://vercel.com/geist/modal) with a visible heading, a matching headingId and an explicit cancel action. Compose standard dialogs with `ModalBody` and `ModalActions`. Use `ModalHeading` for a heading with a labeled close button. The native dialog manages modality. The shared wrapper handles Escape and restores focus. Follow the [Web Interface Guidelines](https://vercel.com/design/guidelines) for keyboard reachability, visible focus, reduced motion, truncation and feedback. Use `ListMessage` for short inline results and the [empty state](https://vercel.com/geist/empty-state) pattern for an explanatory title and one useful action.

## Toasts and appearance

Measured in Chrome using the live [Toast examples](https://vercel.com/geist/toast). The desktop stack sits 24px from the bottom right. Toasts use a 420px maximum width, 16px padding, 12px radius, the three soft layers of the menu shadow and 14px/21px text. Only the default variant adds a 1px outline. The default surface is white in light mode and black in dark mode. Success, warning and error use blue-700, amber-800 and red-800. The 32px close control contains a 16px cross. An action uses a second row with Dismiss and a small primary button. Timed examples start dismissing after about 3.5s. The newest three cards stack at 100%, 95% and 90% scale. We clicked Success five times with identical text. Hover paused the timers and expanded three full-width cards with 20px gaps. Dismissing one revealed the next unexpired card.

Use [useToast](../../../../src/renderer/ui/toast.tsx) once per completed operation. Each call has its own lifetime. Group repeated polling events at the source. Keep confirmation text short and omit the trailing period. Explain how to recover from an error. Preserve a toast when action is required. Keep a durable recovery control and the underlying guard in place after dismissal. Reserve assertive announcements for blocking errors. Keep toasts fixed to the bottom right throughout drawer and modal transitions. The local provider moves one portal into the active dialog as a manual popover to preserve focus access, position and timers. Local adaptations include a 16px mobile inset, dark text on amber for contrast, pausing on keyboard focus and a separate preview provider for playground messages.

The [Theme Switcher](https://vercel.com/geist/theme-switcher) example uses three 32px circular controls with 16px icons. Use [ThemeSwitcher](../../../../src/renderer/ui/theme-switcher.tsx) with labeled native radios in System, Light, Dark order. The [Spinner](https://vercel.com/geist/spinner) reference uses a 16px radial loader with a one-second cycle. Our thread spinner uses a continuous fading ring from the owner's reference and stays still with reduced motion.

## Motion

Measured in Chromium in both themes from the official examples, using the running animations and their computed keyframes on open and close.

- [Button](https://vercel.com/geist/button) transitions use 150ms with `cubic-bezier(0.4, 0, 0.2, 1)`. Use `--motion-control` for the local hover and focus crossfade. The `ui-swap` container fades `ui-swap-rest` out as its `ui-swap-action` appears. Touch layouts keep the action visible.
- [Toast](https://vercel.com/geist/toast) fades and slides vertically by its height over 350ms with `cubic-bezier(0.25, 0.75, 0.6, 0.98)`.
- [Collapse](https://vercel.com/geist/collapse) changes height and rotates its chevron 90° over 200ms with `cubic-bezier(0.4, 0, 0.2, 1)`.
- [Modal](https://vercel.com/geist/modal) fades from zero opacity and scales from 0.96 to 1 over 300ms with `cubic-bezier(0.175, 0.885, 0.32, 1.1)`. The backdrop fades to 0.8 opacity. Reverse on exit.
- [Drawer](https://vercel.com/geist/drawer) moves from below the viewport in 500ms. Its backdrop fades over 300ms. Both use `cubic-bezier(0.32, 0.72, 0, 1)`.

The Transitions tab reads duration and easing from the CSS tokens. Use the shared Collapse for the subagent count and its list. Keep both in the layout tree so the first selection and subsequent changes can animate in either direction. Closed content must be inert. Local adaptations use CSS grid rows for variable-height disclosures, a horizontal slide for the left drawer and a fade for full-screen panels. Use the motion variables in `ui/foundations.css` and the shared Disclosure and Modal components. Keep the native dialog open through exit and only dismiss the topmost dialog on Escape. Disable motion under `prefers-reduced-motion: reduce`. Verify both directions in the playground’s Transitions tab.

## Application shell

These layout dimensions and behaviors are specific to Context Studio.

- Keep the mark, name and right-aligned toggle together. Align the divider with the 284px Threads rail. At 820px and below use a drawer below the header. Keep titles in Threads and reload and Save on the right.
- Group threads by recency. Support ⌘K search. Reveal collapsed subagents for the active group. Swap timestamps or running spinners for info on hover and keyboard focus. Keep info visible on touch screens. When the rail is hidden, show the active spinner beside Save. Copy unabridged IDs and paths from the info dialog.
- Connect subagents with 1px gray-500 lines under the toggle chevron. End the line with a rounded corner at the last visible child. Reserve the fork icon for standalone forks.
- Show active tokens, limit, segmented meter (up to 144px), changes and full history without approximation signs. At 1120px and above use the header. Below that width place usage above search and the All, Messages, Tools and Editable filters.
- Use [EntryGroup](../../../../src/renderer/editor/entry-group.tsx) for Compacted context, Shared history and consecutive generic Tool outputs. Start groups collapsed. Align the icon, label and token estimate with entry rows. Keep the chevron inside the full-row trigger, aligned with Delete on the right. Pass the full entry count to the Plug icon for Tool outputs. Reuse the image indicator for the whole group. Show a shared lock once when it applies to the entire group.
- Use the [tool icon and label registry](../../../../src/renderer/editor/tool-presentation.ts). Keep the terminal icon and original tool name when the action is uncertain. Use the brain for reasoning.
- [EntryStats](../../../../src/renderer/editor/entry-stats.tsx) groups muted 14px indicators before the token badge. Show the image count for multiple images, a key for `hasEncryptedContent` and a pencil for editable text. Hide the pencil during pending deletion. Give each indicator a tooltip and accessible label. Keep the group together when the header wraps.
- When an entry allows neither editing nor deletion, show the disabled amber [ReadOnlyLock](../../../../src/renderer/editor/entry-card.tsx) in the action slot unless a lock badge already explains the restriction. Keep Delete available for entries that can be removed as a whole. Use selectable, wrapping text for read-only content and reserve resizable fields for edits.
- Follow the dense [Deployments list](https://vercel.com/dashboard). In both themes Chrome measured 48px rows including the divider, 12px insets, 20px identity marks and 13px mono metadata. Locally, center a 16px [neutral role glyph](colors.md#context-studio-roles) in that space, leave 8px before the label and align counts like `36t`. Allow extra height when labels wrap.
- Load entries progressively. Start collapsed, hide text until expanded and omit individual chevrons. Keep lock badges for shared entries. Reveal Delete on hover, focus or expansion and keep it visible on touch. Keep Reset and Undo visible when available. Preserve independent keyboard controls, protected content and drafts through filtering and collapse.
- Default to system appearance. Settings and the playground header share the saved override.
- Keep manual backup and version history in Settings. Pair each Restore action with a labeled delete icon and a destructive confirmation identifying the selected version. Use the book icon in development for the component playground. The playground uses tablist semantics with arrow, Home and End keys.
