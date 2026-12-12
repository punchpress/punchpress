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

## Responsibility Groups

| Group | Examples |
| --- | --- |
| Construction | `new Editor({ assets, fontFaces, rasterSurface, initialZoom, accent })`: `assets` is a host `PunchAssetStore`, `fontFaces` host `PunchFontFace[]`. |
| Records | `store` (record store: `put`, `update`, `remove`, `get`, `listen`, `mergeRemoteChanges`, `sideEffects`), `sessionStore` (Zustand session state), `run(fn, { history })`, `getSnapshot`, `loadSnapshot`. |
| Document | `newDocument`, `loadDocument`, `serializeDocument`, `serializeDocumentAsync`, `exportDocument`, `createDocumentSaveCheckpoint`, `markDocumentSaved`. |
| Nodes | `addTextNode`, `addShapeNode`, `addArtboardNode`, `insertNodes`, `updateNode`, `deleteSelected`, `duplicate`, `groupSelected`, `ungroup`. |
| Active layer and selection | `activeLayerId`, `activeLayer`, `select`, `setSelectedNodes`, `toggleSelection`, `clearSelection`, `ensureSelected`, `isSelected`. |
| Layering | `bringToFront`, `sendToBack`, `setNodeOrder`, `moveNodeToParent`, `toggleVisibility`. |
| Appearance | `addFill`, `addStroke`, `updateAppearanceLayer(slot, patch)`, `removeAppearanceLayer(slot)`, `moveAppearanceLayer(slot, toIndex)`, `setAppearance(appearance)`, `setPaintKind(slot, kind)`, `setGradientAngle(slot, degrees)`, `getGradientAngle(slot)`, `canAlignStrokes()` (false when a target has only open contours); `updateAppearanceLayer` also accepts a whole `paint`; `slot` is `{ list, index }`, `nodeIds` defaults to the selection, and each call is one undo step. Reads: `getSelectionAppearance()` (shared stack, or the first stack when mixed), `getAppearanceLayerIds(list)`, `getAppearanceLayer(list, layerId)` (layer and current slot; ids differ between equal stacks, so controls resolve the slot when they dispatch). |
| Effects | `addEffect(kind?)`, `updateEffect(index, patch)` (`color`, `opacity`, `x`, `y`, `blur`, `enabled`; validated and clamped), `removeEffect(index)`, `moveEffect(index, toIndex)`, `setEffects(effects)`, `getSelectionEffects()`, `getEffectIds()`, `getEffect(effectId)` (effect and current index); targets are effect owners (a path inside a vector routes to the vector), `nodeIds` defaults to the selection, and each call is one undo step. |
| Editing modes | `setActiveTool`, `startEditing`, `commitEditing`, `cancelEditing`, `startPathEditing`, `stopPathEditing`. |
| Vector/path | point movement, point deletion, topology operations, curve merge/separate/join, compound paths, boolean operations. |
| Transform | move, resize, rotate, selection drag, text path positioning. |
| Viewport | `zoomIn`, `zoomOut`, `zoomTo`, wheel zoom, focus canvas bounds, pending focus. |
| Fonts | initialize/request local fonts, preload fonts, set last used font, `getMissingFonts`. |
| Clipboard | `copySelection`, `pasteClipboardContent`, `pasteText`. |
| History | `undo`, `redo`, `markHistoryStep`, `commitHistoryStep(mark, effect?)`, `cancelGesture`, `revertToMark`, `hasOpenHistoryStep`, `isDirty`, `subscribeDirtyState`. |
| Inspection | debug dump, selection properties (`getSelectionInspection()` for panel structure, `getSelectionProperty(id)`, `getSelectionColors()`), path corner inspection, overlay state, node geometry, layer rows. |
| Comments | `getCommentThreads(status?)`, `getThreadComments(threadId)`, `getCommentPins()`, `postComment(anchor \| { threadId }, body, authorId?)`, `editComment`, `deleteComment`, `deleteThread`, `resolveThread`, `reopenThread`, `setThreadWork(threadId, "fixing" \| "fixed" \| null, by?)`, `moveThread`; UI state `openThread`, `startComment`, `closeComments`, `setShowResolvedComments`. Never undoable. The author is the `commentAuthor` constructor option. Agents use `readComments`, `answerComment`, `writeComment` (package exports) with frame-local coordinates and typed refusals. |
| Raster host | Constructor-injected `RasterSurfaceResolver` for finite browser or headless Raster targets. |
| Raster editing | Raster aspect lock and async resize session commands; `getRasterTargetState`; Crop start, update, commit, cancel, and preview. |

`getSnapshot`/`loadSnapshot` cover the drawing (`main` lane) only; files
carry comments too. See [Store and history](../internals/store-and-history.md).

Capture a save checkpoint before asynchronous serialization and pass it to
`markDocumentSaved(checkpoint)` after the file write succeeds. Edits committed
while encoding or choosing a destination remain dirty.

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

| Capability | Meaning |
| --- | --- |
| `buildGeometry` / `getGeometrySignature` | Build durable headless render geometry and detect cache staleness. |
| `getFrame` / `getFrameFromGeometry` / `getSurfaceGeometry` / `getLocalBounds` | Return render, selection, transform, or surface frames without DOM reads. |
| `getHitBounds` | Return picking bounds when distinct from visual bounds. |
| `getEditCapabilities` | Report direct-edit affordances for UI. |
| `getSourceKind` / `rasterize` | Classify source (`raster`, `vector`, `text`, `container`, `artboard`, `empty`) and rasterize on demand. |
| `getEditablePathSession` / `canPersistPathEditing` | Expose path-edit source and persistence eligibility. |
| `getResizeMode` | `bounds` (artboard/live shape), `scale` (transform scale), `children` (preview container, commit descendants once), or `none`. |

## Tool Lifecycle Hooks

Tools receive normalized canvas-space inputs and express tool intent:

| Hook | Purpose |
| --- | --- |
| `getPreviewState()` / `getHoverState()` | Transient placement/authoring preview and tool-specific hover. |
| `hasActiveSession()` | Whether the tool owns an in-progress gesture. |
| `onCanvasPointerDown()` / `onNodePointerDown()` | Canvas and node press entry with normalized target data. |
| `onCanvasPointerMove()` / `onCanvasPointerLeave()` | Hover or active gesture motion and cleanup. |
| `onActivate()` / `onDeactivate()` | Tool enter/exit lifecycle. |
| `onPathEditingStopped()` / `onHistoryChanged()` | Reconcile sessions after mode exit or undo/redo. |
| `onKeyDown()` | Tool-specific keyboard handling. |
