---
summary: Routes PunchPress internals docs covering store/history, sync, infinite canvas, mask compositing, font loading, raster runtime, document/export, overlays/interaction, and React/platform boundaries.
read_when:
  - locating the owner of an engine or shell subsystem before refactoring
  - checking non-obvious invariants across store, rendering, raster, export, sync, or React hot paths
---

# Internals

Internals docs preserve non-obvious ownership boundaries, data flow, and
invariants. For the package DAG and target architecture, see
[ARCHITECTURE.md](../../ARCHITECTURE.md).

| System                                                                           | Doc                                                           |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Record store, session store, undo/marks, lanes, side effects                     | [Store and history](store-and-history.md)                     |
| Live sync rooms, clients, room agent peers, sync server                          | [Live sync](sync.md)                                          |
| Infinite canvas, react-infinite-viewer, zoom/pan, coordinate conversion          | [Infinite canvas](infinite-canvas.md)                         |
| Live Canvas2D mask/clip compositor and export parity                             | [Mask compositor](mask-compositor.md)                         |
| Host font faces, local font discovery, previews, missing-font guards             | [Font loading](font-loading.md)                               |
| Finite resident Canvas2D raster runtime, strokes, patches, masks                 | [Raster runtime](raster-runtime.md)                           |
| Dual-layer SVG/folder load-save, clipboard, SVG/PNG export pipeline              | [Document, clipboard & export](document-and-export.md)        |
| Selection/transform sessions, centralized overlays, vector/text/tool boundaries  | [Overlays & interaction](overlays-and-interaction.md)         |
| React bindings, selector update costs, workspace tabs, Electron/browser platform | [React bindings, workspace & platform](react-and-platform.md) |
