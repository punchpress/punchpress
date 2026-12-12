---
summary: Exact contract for embedding the bare canvas `<PunchPressEditor>` and building host chrome from the headless hooks: props, slots, hooks, option schemas, focus and keyboard ownership, CSS scoping, and the public `--pp-*` theme tokens.
read_when:
  - rendering the editor inside another React app, or changing `apps/web/src/embed/` or the hooks in `apps/web/src/editor-react/`
  - adding a global listener, `document`/`window` access, portal, or `:root`/`.dark` CSS to editor UI
  - adding or changing a tool option, selection option, or host action
  - changing which theme tokens a host may override
---

# Embedding

`@punchpress/react` (`packages/react/src/index.ts`) is the public entry. It
exports the bare canvas `PunchPressEditor`, the hooks below, `EditorProvider`,
and the prop, slot, option, asset, and font types. Hosts build their own tool
rail, panels, and menus from the hooks, as tldraw hosts do around
`<TldrawEditor>`. Studio (`<PunchPress>`, `apps/web/src/embed/punch-press.tsx`)
is the standalone app's UI and is not in the package.

## Package

`bun run --cwd packages/react build` bundles `apps/web/src` with Vite library
mode into `dist/index.js` (ESM), `dist/punchpress.css`, and a rolled-up
`dist/index.d.ts`. `pack` writes a tarball to `packages/react/artifacts/`.

```tsx
import { EditorProvider, PunchPressEditor, useTools } from "@punchpress/react";
import "@punchpress/react/punchpress.css";
```

- `react` and `react-dom` (`^19`) are peer dependencies and the only
  externals. Engine and schema are bundled; Studio's Base UI chrome is not.
  Hugeicons Pro icon data for canvas cursors and the text-path flip control
  remain.
- Assets are inlined as data URLs: the Source Sans woff2 subsets in the CSS
  (woff fallbacks dropped), the bundled default font, and the logo. The host
  needs no asset or worker config.
- `packages/react/src/punchpress.css` lists the `apps/web/src` directories
  the package entry reaches as Tailwind sources (`global.css` turns off
  auto-detection), so Studio-only panel and dialog utilities don't ship. A new
  directory the entry imports needs an `@source` line there. The standalone
  app's `studio.css` scans all of `apps/web`.
- Types import only `react` and `zod`; `zod` is a dependency for types alone.
- `examples/embed-host` is a hostile host page (unlayered `:root` tokens,
  `.dark` on `<html>`, element styles) with two bare editors, each with a
  plain-HTML toolbar and properties panel built from the hooks;
  `bun run test:e2e:embed` runs `apps/web/tests/e2e-embed` against it.

## Props

| Prop          | Default   | Contract                                                                                                                                                            |
| ------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `editor`      | created   | Host-owned editor. Mounted on adopt, unmounted (`dispose()`) when swapped or on unmount. Without it the component creates one and loads `snapshot`.                 |
| `snapshot`    | none      | Initial serialized store snapshot JSON, loaded once into a created editor.                                                                                          |
| `onMount`     | none      | `(editor) => cleanup?`. Runs after `editor.mount`; cleanup runs on unmount or editor change. Hand this editor to `EditorProvider` for chrome outside the container. |
| `autoFocus`   | `true`    | Focus the editor on mount.                                                                                                                                          |
| `colorScheme` | `"light"` | `"light"`, `"dark"`, or `"system"` (follows the container window's `prefers-color-scheme`). Persisting a preference is the host's job.                              |
| `components`  | none      | Slot components, see below.                                                                                                                                         |
| `assets`      | data URLs | `PunchAssetStore`. Image import calls `upload` and stores the returned `src`.                                                                                       |
| `fontFaces`   | none      | `PunchFontFace[]`. Added as bundled fonts; bytes are fetched from `src.url`. A changed list applies after mount. `weight` takes `100`-`900`, `normal`, or `bold`.   |
| `localFonts`  | `true`    | `false` drops local font catalog loading and the per-origin last-used font.                                                                                         |
| `className`   | none      | Added to the container.                                                                                                                                             |
| `children`    | none      | Rendered in front of the canvas, inside every editor context.                                                                                                       |

## Slots

`PunchPressEditorComponents`. Every default is `null`: the bare canvas has no
menus, toolbars, or toasts (toasts are dropped without a provider). Slots read
state through the hooks.

| Slot                 | Props                  | Renders                                                                                                              |
| -------------------- | ---------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `InFrontOfTheCanvas` | none                   | Over the canvas, inside the container. Position host UI with `useSelectionScreenBounds()`.                           |
| `ContextMenu`        | `{ nodeId, children }` | Wraps each context-menu trigger (a node's hit area, the selection box). Return `children` wrapped in a menu trigger. |
| `SelectionToolbar`   | none                   | In the canvas overlay layer, hidden while cropping.                                                                  |
| `Toolbar`            | none                   | Docked at the bottom of the canvas; the selection toolbar anchors above it.                                          |

Studio fills these with its Base UI node menu, selection toolbar, and zoom
pill, and wraps the canvas in its tooltip, toast, and merge-curves providers.

## Hooks

All hooks read the editor from context: inside the container, or under
`<EditorProvider editor={editor}>` for chrome outside it.

| Hook                           | Returns                                                                                                                                                                                        |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `useEditor()`                  | The `Editor`.                                                                                                                                                                                  |
| `useValue(read, isEqual?)`     | `read(editor)`, re-evaluated on every `editor.subscribe` signal; re-renders only when the value changes (structural equality by default).                                                      |
| `useTools()`                   | `{ id, label, kbd, isActive, select() }[]` from `TOOL_DEFINITIONS`. Icons are the host's, keyed by `id`.                                                                                       |
| `useActions()`                 | `{ id, label, kbd, enabled, checked?, run() }[]` from `ACTIONS`: undo, redo, delete, duplicate, group, ungroup, bring-to-front, send-to-back, flip-horizontal, flip-vertical, toggle-snapping. |
| `useCanUndo()`, `useCanRedo()` | Booleans.                                                                                                                                                                                      |
| `useSelection()`               | `{ ids, nodes }`.                                                                                                                                                                              |
| `useLayers()`                  | Layer rows (`editor.getLayerRow`) front to back, each with `children`.                                                                                                                         |
| `useToolOptions()`             | The active tool's option group with controls, or `null`.                                                                                                                                       |
| `useSelectionOptions()`        | The selection's option groups with controls.                                                                                                                                                   |
| `useSelectionScreenBounds()`   | `{ left, top, width, height }` in container pixels, live during pan, zoom, move, rotate, and multi-selection resize (a single node's box resize lands on release); `null` without a selection. |
| `useChromeProps()`             | `{ "data-pp-chrome": editor.id }` to spread on host chrome, including popover and menu content the host portals to `document.body`.                                                            |

`kbd` strings are display data: `+`-joined, lowercase, `mod` is Cmd on macOS
and Ctrl elsewhere (`mod+shift+z`, `shift+h`, `]`). The editor owns the
shortcuts themselves. Tools sharing a letter list it unshifted: `w` picks
Quick Selection, and Shift+W cycles to Magic Wand.

## Option schemas

Specs are plain, serializable data from the engine
(`packages/engine/src/document/options/`), so agents can list and set the same options.

```ts
type OptionSpec =
  | {
      kind: "number" | "range";
      id;
      label;
      min?;
      max?;
      step?;
      unit?: "px" | "deg" | "percent";
      curve?: "log";
    }
  | { kind: "enum"; id; label; values: { value: string; label: string }[] }
  | { kind: "bool"; id; label }
  | { kind: "color"; id; label; allowNone? }
  | { kind: "font"; id; label };
// Every spec may set `advanced: true` for options a host can tuck away.
type SharedValue<T> = { type: "shared"; value: T } | { type: "mixed" };
```

- Values are in stored units. `percent` stores 0 to 1; show it ×100.
- Each control from the hooks adds `set(value)` and `beginScrub()`.
- Tool options: Brush and Eraser (preset, color on Brush, size, opacity, flow,
  hardness; advanced spacing, angle, roundness, smoothing, scatter, size and
  angle jitter), Shape (kind), Text (font), and the pixel selection tools:
  Marquee (mode, shape, feather, `antiAlias`), Lasso (mode, kind, feather,
  `antiAlias`; `magneticWidth`, `magneticContrast`, `magneticFrequency` only
  while kind is `magnetic`), Magic Wand (mode, tolerance 0 to 255,
  `antiAlias`, contiguous, `sampleAllLayers`), Quick Selection (mode with New,
  Add, Subtract only; size, `antiAlias`, `sampleAllLayers`).
- Selection options, grouped Layout, Shape, Text, Appearance: x, y, width,
  height, shape kind, corner radius (max is the tightest across the
  selection), font, font size, tracking, warp kind, opacity, `fillColor`,
  fill rule, artboard background. An option appears only when every selected
  node supports it; single-node options drop out on multi-selection.
  `fillColor` appears only when every target's first fill is solid, and reads
  `mixed` when their colors differ.
- Precedence: selection options are empty unless the Select or Node tool is
  active; tool options are the active tool's. A host shows both lists.
- Font values: `{ family, weight?, style? }` resolves to the same font as a
  matching `fontFaces` entry; a catalog descriptor with `postscriptName` is
  kept as is.
- Validation: `set` clamps finite numbers to `min`/`max` and ignores
  non-numbers, unlisted enum values, unparseable colors, and options absent
  for the current state.
- Equality: identical editor state returns the same option objects, so
  unrelated store writes (hover, modifiers) don't re-render a panel.
- Scrubs: call `beginScrub()` on pointerdown and `commit()` on pointerup.
  Selection writes in between preview live and land as one undo step;
  `cancel()` restores the values from before. Tool options never touch
  history. The editor commits an open scrub on blur and before the next
  history-recording command (any other command, undo, redo, setting a
  different option, the next `beginScrub()`), so an unmounted slider can't
  leave history coalescing. Hosts should still commit on unmount and on
  `lostpointercapture`.

## Focus and keyboard

- One editor on a page is focused. Pointerdown inside an editor focuses it;
  pointerdown or focus outside it blurs it. Focus falling to `body` keeps it.
  However an editor gains focus (pointer, Tab, `autoFocus`, `editor.focus()`),
  every other editor in the same document blurs.
  The container gets `pp-container__focused` while focused.
- Host chrome outside the container that spreads `useChromeProps()` counts as
  inside its editor wherever it sits in the document, so spread it on
  portaled popover content too: pressing it focuses that editor without taking DOM focus
  from the control, and blurs every other editor. Shortcuts skip key events
  whose target is an `input`, `textarea`, `select`, or contenteditable.
- Keydown/keyup and copy/paste listen on the owner document and act only for
  the focused editor. `editor.mount()` adds no `window` listeners; `window`
  keeps only `blur`, which releases held keys.
- Studio's editor-scoped shortcuts (cmd+K, perf HUD, web document commands) use
  `useFocusedEditorKeyDown`. Listeners added during a gesture that started in
  the editor may use `window`/`document` for the life of that gesture.

## DOM and CSS

- The container is `.pp-container[data-editor-shell-root]` with
  `tabIndex=-1` and `role="application"`. Query editor DOM through
  `useContainer()`, never `document.querySelector`.
- Popovers, menus, tooltips, selects, and dialogs portal into
  `.pp-portal-host`, the container's last child (`position: fixed; inset: 0`).
  Toasts render inside the container.
- A PostCSS pass prefixes every top-level rule with `.pp-container` and maps
  `:root`, `:host`, `html`, and `body` to it. Dark tokens live on
  `.pp-container.pp-theme__dark`; the Tailwind `dark:` variant is
  `&:is(.pp-theme__dark *)`. Do not write `.dark` or `:root` selectors.
- Size Studio UI against the editor, not the viewport: the Studio root is the
  `pp-studio` size container (`cq*` units, `@container pp-studio`).

## Theme tokens

A host overrides these by setting `--pp-<name>` on any ancestor; both color
schemes read the override. All other tokens are private.

`background`, `foreground`, `card`, `card-foreground`, `popover`,
`popover-foreground`, `primary`, `primary-foreground`, `secondary`,
`secondary-foreground`, `muted`, `muted-foreground`, `accent`,
`accent-foreground`, `destructive`, `destructive-foreground`, `border`,
`input`, `ring`, `radius`, `font-sans`, `pane-surface`, `canvas-selected`.
