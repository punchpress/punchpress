---
summary: Explains selection state, transform preview-vs-commit sessions, centralized canvas overlays, and the engine/overlay boundaries for tools, vector path editing, and inline text editing.
read_when:
  - changing selection actions, drag/resize/rotate sessions, `canvas-overlay`, Paper-backed path sessions, or inline text editing
  - debugging undo boundaries, preview placement drift, stale vector/hover chrome, or transform jitter
---

# Overlays & Interaction

## Selection & Transform Sessions

- Engine selection state stores selected node ids, `activeLayerId`, and focused group id; selection bounds derive from `NodeCapabilities` frames without DOM reads.
- Move, resize, rotate, and selection drag use session objects that publish transient preview state during pointer motion and commit one document change at gesture end.
- **Preview placement:** `editor.getPreviewPlacementNodeIds()` resolves moving shells once at gesture start. A group/artboard root moves committed leaves plus vector/dense-group surfaces whose leaves are all committed. Tree queries (`isDescendantOf`, `getEffectiveSelectionNodeIds`) read `NodeTreeManager`'s cached index—never rebuild document-wide maps per frame.
- **Selected roots vs. commit targets:** Resize and rotate keep selected containers (groups, vector containers, imported SVG roots) as one interactive preview root during live gestures and expand descendants only at commit time (or when a node capability absorbs resize directly via bounds). Artboards never rotate; containers rotate via descendants on commit.

## Centralized Canvas Overlays

- Engine exposes overlay query state; React renders host overlays (viewport space), stage overlays (canvas space), selection/transform chrome, text path guides, vector path overlays, and contextual toolbars.
- Repeated visual roles (guide, ghost, handle, indicator, warning) share semantic overlay tokens and primitives rather than per-feature styling.
- Cursor resolution happens solely at the canvas boundary via semantic data attributes and overlay cursor tokens (see [Canvas cursor behavior](../decisions/canvas-cursor-behavior.md)).

## Editing Subsystem Boundaries

- **Tools (`packages/engine/src/tools/`):** Engine-owned state machines owning hover, placement previews, active sessions, and tool-specific shortcuts; shared behavior lives in editor commands/interaction modules.
- **Vector editing (3-layer boundary):** (1) Durable path/vector nodes in the engine, (2) compiled render surfaces for normal canvas rendering, (3) specialized Paper-backed edit overlays. Active Paper drags write transient preview contours and commit once through engine path actions on pointer-up. Paper is allowed only in path-edit sessions, boolean/compound compilation, and SVG import normalization—never in saved models or normal canvas rendering (see [Vector render surface pipeline](../decisions/vector-render-surface-pipeline.md)).
- **Text editing:** Engine owns metrics, tracking, warps, hit regions, and fallback bounds; React's text editor overlay owns only the browser text input surface, caret/selection rendering, and DOM input events, writing durable edits back to the text node.
- **Live shapes:** Shape engines preserve live polygon/ellipse/star parameters and corner radii until a topology or bezier edit breaks the family and explicitly converts to path artwork.
