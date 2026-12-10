---
summary: Exact contract for embedding the editor with `<PunchPress>`/`<PunchPressEditor>`: props, component slots, focus and keyboard ownership, CSS scoping, and the public `--pp-*` theme tokens.
read_when:
  - rendering the editor inside another React app, or changing `apps/web/src/embed/`
  - adding a global listener, `document`/`window` access, portal, or `:root`/`.dark` CSS to editor UI
  - changing which theme tokens a host may override
---

# Embedding

`@punchpress/react` (`packages/react/src/index.ts`) is the public entry. It
exports `PunchPress`, `PunchPressEditor`, `useEditor`, `useEditorValue`, the
`Editor` type, and the prop, slot, asset, and font types. The standalone web
and desktop app is one host of `<PunchPress>`.

## Package

`bun run --cwd packages/react build` bundles `apps/web/src` with Vite library
mode into `dist/index.js` (ESM), `dist/punchpress.css`, and a rolled-up
`dist/index.d.ts`. `pack` writes a tarball to `packages/react/artifacts/`.

```tsx
import { PunchPress } from "@punchpress/react";
import "@punchpress/react/punchpress.css";
```

- `react` and `react-dom` (`^19`) are peer dependencies and the only
  externals. Engine, schema, Base UI, and Hugeicons are bundled.
- Assets are inlined as data URLs: the Source Sans woff2 subsets in the CSS
  (woff fallbacks dropped), the bundled default font, and the logo. The host
  needs no asset or worker config.
- Types import only `react` and `zod`; `zod` is a dependency for types alone.
- `examples/embed-host` is a hostile host page (unlayered `:root` tokens,
  `.dark` on `<html>`, element styles) with two bare editors;
  `bun run test:e2e:embed` runs `apps/web/tests/e2e-embed` against it.

## Props

| Prop | Default | Contract |
| --- | --- | --- |
| `editor` | created | Host-owned editor. Mounted on adopt, unmounted (`dispose()`) when swapped or on unmount. Without it the component creates one and loads `snapshot`. |
| `snapshot` | none | Initial `.punch` contents, loaded once into a created editor. |
| `onMount` | none | `(editor) => cleanup?`. Runs after `editor.mount`; cleanup runs on unmount or editor change. |
| `autoFocus` | `true` | Focus the editor on mount. |
| `colorScheme` | `"light"` | `"light"`, `"dark"`, or `"system"` (follows the container window's `prefers-color-scheme`). Persisting a preference is the host's job. |
| `components` | Studio | Slot overrides, see below. |
| `assets` | data URLs | `PunchAssetStore`. Image import calls `upload` and stores the returned `src`. |
| `fontFaces` | none | `PunchFontFace[]`. Added as bundled fonts; bytes are fetched from `src.url`. |
| `localFonts` | `true` | `false` drops local font catalog loading and the per-origin last-used font. |
| `className` | none | Added to the container. |
| `children` | none | Rendered in front of the canvas, inside every editor context. |
| `hideUi` (`PunchPress`) | `false` | Render only the canvas, `InFrontOfTheCanvas`, and children. |

## Component slots

`PunchPressComponents` maps slot names to a component or `null` (hidden).
Slots take no props; they read state through `useEditor`/`useEditorValue`.

| Slot | Default |
| --- | --- |
| `TopBar` | `null` (the standalone app passes its tabs and document menu) |
| `ToolRail` | Studio tool rail |
| `Inspector` | Studio properties and Layers column |
| `ZoomControl` | Zoom pill in the canvas toolbar slot |
| `CommandMenu` | Command menu (cmd+K) |
| `InFrontOfTheCanvas` | `null` |

## Focus and keyboard

- One editor on a page is focused. Pointerdown inside an editor focuses it;
  pointerdown or focus outside it blurs it. Focus falling to `body` keeps it.
  The container gets `pp-container__focused` while focused.
- Keydown/keyup and copy/paste listen on the owner document and act only for
  the focused editor. `editor.mount()` adds no `window` listeners; `window`
  keeps only `blur`, which releases held keys.
- Editor-scoped shortcuts (cmd+K, perf HUD, web document commands) use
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
- Size UI against the editor, not the viewport: the Studio root is the
  `pp-studio` size container (`cq*` units, `@container pp-studio`).

## Theme tokens

A host overrides these by setting `--pp-<name>` on any ancestor; both color
schemes read the override. All other tokens are private.

`background`, `foreground`, `card`, `card-foreground`, `popover`,
`popover-foreground`, `primary`, `primary-foreground`, `secondary`,
`secondary-foreground`, `muted`, `muted-foreground`, `accent`,
`accent-foreground`, `destructive`, `destructive-foreground`, `border`,
`input`, `ring`, `radius`, `font-sans`, `pane-surface`, `canvas-selected`.
