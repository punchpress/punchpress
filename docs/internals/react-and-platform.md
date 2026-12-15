---
summary: Explains the React editor bridge, selector update-cost invariants, workspace tab lifecycle, panel/command routing, and browser vs. Electron platform boundaries.
read_when:
  - changing `apps/web/src/editor-react`, `apps/web/src/workspace`, `apps/web/src/platform`, Studio panels, or `apps/desktop/src-electron`
  - debugging wasted React re-renders, stale editor instances, dirty-state leaks, or web/desktop file, font, and menu differences
---

# React Bindings, Workspace & Platform

React, panels, workspace tabs, and Electron are thin clients around the headless `Editor`.

## React Bridge & Selector Cost Rules

`apps/web/src/editor-react/` owns `create-configured-editor.ts`, `EditorContext`, `useEditor()`, `useEditorValue()`, `useEditorViewportValue()`, and `useEditorClipboardEvents()`. `<PunchPressEditor>` (`apps/web/src/embed/`) provides container, portal host, slots, and toasts ([Embedding](../reference/embedding.md)).

Every store update runs every mounted selector (`useEditorValue` compares with one-level `shallow` equality). Follow these hot-path rules:

- Return primitives, store references, or engine-cached values—never fresh nested objects/arrays. Pass module-level or memoized selectors when walking many nodes.
- Key per-node canvas art on `editor.getNodeArtRevision(nodeId)`, never on `state.nodes`.
- Use `useEditorSurfaceSelection` for per-node art and `useLayerComposite` for render layers so drags re-render only moved shells; `canvas/placement/` writes shell/wrapper styles directly outside React.
- Render layers memoize on engine layer object identity; unchanged layers never re-render on structural edits.
- Menu popups subscribe inside their popup content so closed menus do zero work.
- Inspector root subscribes only to layout shape; each section, row, and control subscribes to its own primitives (resolving layer/effect slots by id on dispatch; remounting lists on selection change). `node-property-edit-render-path` gates these counts.
- Camera presentation reads `useEditorViewportValue(selector)` (returning primitives on the live viewport channel), never `state.viewport`.
- Providers above the editor shell subscribe only to narrow signals like `subscribeDirtyState`.

## Workspace Tabs & Panels

- **Tabs (`apps/web/src/workspace/`):** Standalone Home keeps document commands mounted but suspends the canvas and its input handlers. The workspace finishes reading the local Scratchpad before mounting the editor and starting debounced autosave (explicit flushes on tab switch/dispose keep writing until latest edit is saved). Room links skip local restoration and autosave. File-backed tabs own basename, file handle/key, and configured editor instance; switching tabs mounts the next editor and disposes the previous active one. Dirty badges subscribe to `subscribeDirtyState`. Visible file tabs use `editor.document.getThumbnail()` to prefer the populated cover, then frame the first populated artboard or loose artwork. React refreshes visible thumbnails after edits settle, supplies resident raster previews and downsamples the result in memory using the same renderer as Home.
- **Panels & commands:** `components/layouts/studio/` composes the sole Studio layout (title bar, tool rail, floating Layers, inspector cards, zoom dock). Panels and document command hooks dispatch editor commands and coordinate modal blocking without owning document policy.

## Browser & Electron Platform Boundaries

Platform code returns host data or dispatches editor commands; it never owns document semantics, selection policy, or history.

- **Browser (`apps/web/src/platform/`):** `browser-fs-access` open/save, browser recent documents, `queryLocalFonts`, SVG import picker, and desktop menu bridge types/state adapters.
- **Desktop (`apps/desktop/src-electron/`):** Main window controller, typed `window.electron` preload API, native file/folder handlers (binary `.design` with atomic replacement and embedded Home previews, `.svg`, plain-folder workspaces via `workspace-folders.ts`, PNG/JPG tagged `kind: "image"` for `editor.openImage`, `openable-files.ts`, Finder `folder-icon.ts`, `punchpress://open` links via `open-links.ts`), local font enumeration + sibling `./fonts/` loading, native menu routing, and auto-updater.
