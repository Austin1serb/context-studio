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
- In the [Button](https://vercel.com/geist/button) Upload examples, prefix and suffix SVGs measured 14px on the medium text button. Icon-only controls used 16px SVGs across the 24px, 32px, 36px and 40px heights. Context Studio applies `--icon-inline` (14px) to all text buttons, including Create backup, and `--icon-control` (16px) to standard icon buttons. Local exceptions use the inline size for compact actions and `--icon-small` (12px) for badge icons. The clickable area is independent of the glyph size.
- The examples use the Geist focus ring or field focus border. Respect reduced motion. Verify hover, focus-visible, pressed and disabled states in the playground.
- [Badge](https://vercel.com/geist/badge) has a 24px default height, 12px horizontal padding and a 12px medium label. Pair [Status Dot](https://vercel.com/geist/status-dot) with text. Never rely on hue alone.
- [Tabs](https://vercel.com/geist/tabs) provided the 50px row and 14px regular labels. The [navigation demo](https://github.com/vercel-labs/vercel-nav-demo) uses a 48px row and a 2px active underline. We used the current Geist row height with that underline.

## Local composition and behavior

Import primitives from [ui/controls.tsx](../../../../src/renderer/ui/controls.tsx). Use the default secondary Button for supporting actions, primary for the main action and IconButton with a descriptive label for compact tools. Import named icons from `@nebutra/icons`. It is a third-party icon set. Use native input, select, [checkbox](https://vercel.com/geist/checkbox) and button semantics. Preserve disabled behavior and give every field an accessible name.

Use [Modal](https://vercel.com/geist/modal) with a visible heading, a matching headingId and an explicit cancel action. The native dialog manages modality. The shared wrapper handles Escape and restores focus. Follow the [Web Interface Guidelines](https://vercel.com/design/guidelines) for keyboard reachability, visible focus, reduced motion, truncation and feedback. Use the [empty state](https://vercel.com/geist/empty-state) pattern for an explanatory title and one useful action.

## Toasts and appearance

Measured in Chrome using the live [Toast examples](https://vercel.com/geist/toast). The desktop stack sits 24px from the bottom right. Toasts use a 420px maximum width, 16px padding, 12px radius, menu shadow and 14px/21px text. The default surface is white in light mode and black in dark mode. Success, warning and error use blue-700, amber-800 and red-800. The 32px close control contains a 16px cross. An action uses a second row with Dismiss and a small primary button. Timed examples start dismissing after about 3.5s. Up to three cards stack at 100%, 95% and 90% scale and expand on hover with 20px gaps.

Use [useToast](../../../../src/renderer/ui/Toast.tsx) once per completed operation. Keep confirmation text short and omit the trailing period. Explain how to recover from an error. Preserve a toast when action is required. Keep a durable recovery control and the underlying guard in place after dismissal. Reserve assertive announcements for blocking errors. The viewport follows native dialogs. Local adaptations include a 16px mobile inset, dark text on amber for contrast, pausing on keyboard focus and a separate preview provider for playground messages.

The [Theme Switcher](https://vercel.com/geist/theme-switcher) example uses three 32px circular controls with 16px icons. Use [ThemeSwitcher](../../../../src/renderer/ui/ThemeSwitcher.tsx) with labeled native radios in System, Light, Dark order. The [Spinner](https://vercel.com/geist/spinner) reference uses a 16px radial loader with a one-second cycle. Our thread spinner uses a continuous fading ring from the owner's reference and stays still with reduced motion.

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

- Keep the studio mark, name and right-aligned sidebar toggle in that order in the persistent 60px header. Align the divider with the Threads rail. Keep the conversation title in Threads. Keep reload and Save on the right. Swap a thread’s timestamp for a small info button on hover or keyboard focus. Keep the action visible on touch screens. Show a spinner for a running thread. When the rail is hidden, show the active thread’s spinner by the document actions. Default to system appearance and persist the user’s override from Settings.
- Use a 284px Threads rail and a drawer below the header at 820px and below. Group rows by recency. Reveal the subagent toggle only for the active thread group. Keep subagents collapsed by default and animate their disclosure with the shared transition, respecting reduced motion. Support ⌘K search.
- Show token estimates without approximation symbols. Pair the active count and limit with a segmented meter up to 144px wide. Keep the full-history total, then All, Messages and Tool outputs with search. Load entries progressively as the user scrolls. Start every entry collapsed. Omit leading chevrons on editor rows and keep the entire header operable by keyboard. Use 30px circles for role icons and the brain icon for reasoning. Use entry lock pills for shared ranges. Abbreviate entry counts as `36t` and use one hover background across the header. Put editing actions beside the disclosure button and retain text when collapsed. Preserve active read-only content, compacted context and drafts across filters. Keep internal IDs and paths in the info dialog and copy the unabridged values.
- Keep manual backup and version history in Settings. Pair each Restore action with a labeled delete icon and a destructive confirmation identifying the selected version. Use the book icon in development for the component playground. The playground uses tablist semantics with arrow, Home and End keys.
