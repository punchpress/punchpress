---
summary: Groups the public Editor facade, NodeCapabilities extension seam, and Tool event lifecycle hooks.
read_when:
  - adding, renaming, or removing methods on `packages/engine/src/editor.ts`
  - adding a node type or changing `packages/engine/src/nodes/node-capabilities.ts`
  - changing a tool class, tool lifecycle hooks, or canvas pointer dispatch
---

# Editor API

`Editor` is the product command and inspection facade. React, tests, automation,
and future clients should converge here instead of inventing parallel behavior.
`Editor` is a zero-mixin thin root class exposing 9 typed readonly domain facets
(`appearance`, `collaboration`, `document`, `history`, `nodes`, `raster`,
`selection`, `tools`, `viewport`) plus its small core lifecycle surface
(mounting, focus, subscriptions, and `run`).

Each facet's methods are its interface in
`packages/engine/src/<domain>/editor-*-api.ts`. The `nodes` facet is put together
in `packages/engine/src/editor-nodes-api.ts`.

## Snapshots and Saving

`document.getSnapshot`/`document.loadSnapshot` cover the drawing (`main` lane)
only; files carry comments too. See
[Store and history](../internals/store-and-history.md).

Capture a save checkpoint (`editor.document.createSaveCheckpoint()`) before
asynchronous serialization and pass it to `editor.document.markSaved(checkpoint)`
after the file write succeeds. Edits committed while encoding or choosing a
destination remain dirty.

## Rules

- Public methods should be operation-first and product-shaped.
- UI entry points representing the same action should call the same editor
  method or session model.
- Keep DOM, pointer capture, native dialogs, and platform-specific file handles
  outside the engine facade.
- Browser Raster canvas allocation, decode, and presentation stay behind the
  injected surface resolver; the engine sees only finite Raster contracts.
- Resident Raster surfaces remain authoritative across pointer release.
  Asynchronous document and export paths snapshot their latest committed
  revision through the injected resolver.

## Node Capabilities

Registered node types: `artboard`, `empty`, `group`, `image`, `path`, `shape`,
`text`, `vector`. Each node family implements `NodeCapabilities` under
`packages/engine/src/nodes/<type>/` instead of adding canvas-wide `switch`
branches.

| Capability                                                                    | Meaning                                                                                                                        |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `buildGeometry` / `getGeometrySignature`                                      | Build durable headless render geometry and detect cache staleness.                                                             |
| `getFrame` / `getFrameFromGeometry` / `getSurfaceGeometry` / `getLocalBounds` | Return render, selection, transform, or surface frames without DOM reads.                                                      |
| `getHitBounds`                                                                | Return picking bounds when distinct from visual bounds.                                                                        |
| `getEditCapabilities`                                                         | Report direct-edit affordances for UI.                                                                                         |
| `getSourceKind`                                                               | Classify source: `raster`, `vector`, `text`, `container`, `artboard`, or `empty`.                                              |
| `getEditablePathSession` / `canPersistPathEditing`                            | Expose path-edit source and persistence eligibility.                                                                           |
| `getResizeMode`                                                               | `bounds` (artboard/live shape), `scale` (transform scale), `children` (preview container, commit descendants once), or `none`. |

## Tool Lifecycle Hooks

Tools receive normalized canvas-space inputs and express tool intent:

| Hook                                               | Purpose                                                        |
| -------------------------------------------------- | -------------------------------------------------------------- |
| `getPreviewState()` / `getHoverState()`            | Transient placement/authoring preview and tool-specific hover. |
| `hasActiveSession()`                               | Whether the tool owns an in-progress gesture.                  |
| `onCanvasPointerDown()` / `onNodePointerDown()`    | Canvas and node press entry with normalized target data.       |
| `onCanvasPointerMove()` / `onCanvasPointerLeave()` | Hover or active gesture motion and cleanup.                    |
| `onActivate()` / `onDeactivate()`                  | Tool enter/exit lifecycle.                                     |
| `onPathEditingStopped()` / `onHistoryChanged()`    | Reconcile sessions after mode exit or undo/redo.               |
| `onKeyDown()`                                      | Tool-specific keyboard handling.                               |
