---
summary: Explains how masked layers, clip groups, and mask view paint live on canvas through one Canvas2D compositor per paint unit, and how it stays equal to PNG export.
read_when:
  - changing how masks, clipping, or mask view render on canvas
  - debugging a canvas/export mismatch on a masked or clipped layer
  - changing render tree item kinds, dense surfaces, or drag previews around masked content
---

# Mask Compositor

DOM layers cannot express layer masks over a resident raster, clipping
(`source-atop`), or mask view, so the canvas paints those paint units itself.

## Ownership

- The engine render tree wraps each masked node, clip group (keyed by its
  base), or mask-viewed node in a `composite` item. Its `children` are the
  unit's ordinary items, mounted at opacity 0 so hit testing, placement, and
  resident raster surfaces work unchanged. Nested masks and clips inside a
  composite do not get their own composite. A group holding a masked or
  clipped descendant never collapses to a dense surface. The text being edited
  paints uncomposited so its live preview shows.
- `getCompositePlan(editor, nodeId)` (engine) mirrors the export paint tree:
  content, layer mask, vector mask, shadows, opacity, and clip stacks, with
  every matrix in document space, plus the unit's output ink.
- `components/canvas/composite/` paints the plan into one canvas covering the
  unit's ink on screen at device resolution: rasters from the resident
  Canvas2D, other leaves from their appearance SVG, masks from an alpha canvas
  kept in step with the engine's mask plane.

## Invariants

- Export is the reference. The compositor applies the same order and math:
  `m' = (1 - d) + d · blur(m, feather / 2)`, masks multiply, clip stacks land
  `source-atop` on the base's masked content, base shadows paint under the
  group, base opacity applies to the whole group. `mask-canvas.spec.ts`
  holds every mask case to within 2/255 of PNG export at 100%.
- No PNG encode on the paint path. Mask strokes report dirty plane rects
  through `appearance.masks.subscribePixels`; the compositor uploads only those
  rects and
  repaints only the device rect they reach (feather and shadow reach
  included).
- Pan and zoom repaint on the next frame. Until then the canvas keeps its
  stage placement, so content never jumps; only newly exposed edges wait.
- Scratch layers are sized to the paint region. Copying a canvas snapshots its
  whole backing, so oversized scratch canvases make every copy slow.

## Limits

- Each painted layer mask keeps a full-resolution RGBA alpha canvas (a
  4500 × 5400 mask is about 97 MB) so pan and zoom only rescale it. It is
  uploaded in bands and freed when the mask or its layer goes away.
- Feather and shadow reach is capped at 2048 device pixels per side, so a
  feather wider than about a third of that darkens near the paint edge.
- Canvas picking checks mask coverage and clipping bases in document space
  for both painted hits and bounds fallback. Feathered edges use a three-sigma
  approximation, so a faint edge can be selectable where an 8-bit preview
  rounds its opacity to zero. Mask view keeps the mask itself accessible.

## Caching

- `getCompositePlan` rebuilds on any document change but returns the
  previous plan when the rebuild is structurally equal, so an edit repaints
  only the composites it touches.
- Decoded leaf SVGs and images are least recently used first, and the ones
  a mounted composite paints are never evicted, so decode completion cannot
  loop. Scratch layers come from one pool per editor.
- Drag previews: move, rotate, and anchor scale transform the painted unit
  (an unlinked mask stays put unless an ancestor moves); a single-node frame
  resize rebuilds the unit from the previewed node.
