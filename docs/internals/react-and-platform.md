---
summary: Explains the update-cost rules for React selectors, how the workspace orders loading and autosave, and what platform code may own.
read_when:
  - changing `apps/web/src/editor-react`, `apps/web/src/workspace`, `apps/web/src/platform`, Studio panels, or `apps/desktop/src-electron`
  - debugging wasted React re-renders, stale editor instances, dirty-state leaks, or web/desktop file, font, and menu differences
---

# React Bindings, Workspace & Platform

React, panels, workspace tabs, and Electron are thin clients around the headless `Editor`.

## Selector Cost Rules

Every store update runs every mounted selector (`useEditorValue` compares with one-level `shallow` equality). Follow these hot-path rules:

- Return primitives, store references, or engine-cached values—never fresh nested objects/arrays. Pass module-level or memoized selectors when walking many nodes.
- Key per-node canvas art on `editor.nodes.getArtRevision(nodeId)`, never on `state.nodes`.
- Use `useEditorSurfaceSelection` for per-node art and `useLayerComposite` for render layers so drags re-render only moved shells; `canvas/placement/` writes shell/wrapper styles directly outside React.
- Render layers memoize on engine layer object identity; unchanged layers never re-render on structural edits.
- Menu popups subscribe inside their popup content so closed menus do zero work.
- Inspector root subscribes only to layout shape; each section, row, and control subscribes to its own primitives (resolving layer/effect slots by id on dispatch; remounting lists on selection change). `node-property-edit-render-path` gates these counts.
- Camera presentation reads `useEditorViewportValue(selector)` (returning primitives on the live viewport channel), never `state.viewport`.
- Providers above the editor shell subscribe only to narrow signals like `subscribeDirtyState`.

## Work Before Paint

Components can't call effects (`no-use-effect-in-components`). When one has to
measure or draw before the browser paints, use a hook from `editor-react/`:

- `useBeforeEveryPaint`: measure or place something after every commit.
- `useAppliedValue`: hand a changed value to a canvas, a library, or the DOM.
- `useViewportPresentationSync`: restyle on every commit and every camera frame.
- `useMeasuredElement`: read an element's size and follow it.
- `useCanvasSession`: start something that draws or listens until it unmounts,
  such as a canvas painter. It restarts when its `useCallback` changes. Lint
  allows it only in `components/canvas/`.

Timers, unmount cleanup, image loading, and DOM events have hooks in `platform/`.
A hook that `memo()` or `forwardRef` components call keeps their callback with
`useLatestCallback`, not `useEffectEvent`. An app that embeds the editor may run
React 19.2, where `useEffectEvent` goes stale in those components.

## Workspace

- The workspace finishes reading the local Scratchpad before it mounts the editor
  and starts autosave, so autosave can't race the restore. Room links skip both.
- Only the Scratchpad autosaves. Leaving its tab waits for a last save and is
  cancelled if that fails. File tabs save only when the user saves.
- Home keeps document commands mounted but suspends the canvas and its input.

Platform code returns host data or dispatches editor commands. It never owns
document semantics, selection policy, or history.
